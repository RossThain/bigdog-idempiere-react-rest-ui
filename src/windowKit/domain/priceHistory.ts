import runEnvRequest from "../../env/runEnvRequest";
import {getAvailability, getInvoicedPrices, getOpenOrders, getUnconfirmed, type HistoryLine, type HistorySubject, type OpenDemand,
    type StockOnHand, type UnconfirmedLine} from "../../rest/priceHistory";
import {DISPLAY_TYPE, type InfoColumn, type ModelRecord} from "../../rest/types";
import plainField from "./plainField";
import {t} from "../../registry/translate";

// ZK has a price history for these info windows only (InfoBPartnerWindow, InfoProductWindow), by
// AD_Table_ID, which is the same in every iDempiere.
const C_BPARTNER = 291;
const M_PRODUCT = 208;

export const historyKind = (tableId: number): HistorySubject["kind"] | undefined =>
    tableId === M_PRODUCT ? "product" : tableId === C_BPARTNER ? "partner" : undefined;

export type HistoryTab = "price" | "reserved" | "ordered" | "unconfirmed" | "available";

export const HISTORY_TABS: Record<HistoryTab, string> = {
    price: "Price History", reserved: "Reserved Quantity", ordered: "Ordered Quantity", unconfirmed: "Unconfirmed Qty", available: "Available to Promise",
};

// Available to Promise is a product's.
export const historyTabs = (kind: HistorySubject["kind"]): HistoryTab[] =>
    (Object.keys(HISTORY_TABS) as HistoryTab[]).filter((tab) => tab !== "available" || kind === "product");

const columns = (...list: [string, string, number][]): InfoColumn[] =>
    list.map(([columnName, name, displayType], index) => ({ ...plainField(index + 1, columnName, t(name), displayType), queryOperator: "=" }));

const { string, date, quantity, amount, number, yesNo } = DISPLAY_TYPE;

export const historyColumns = (tab: HistoryTab, kind: HistorySubject["kind"]): InfoColumn[] => {
    const name: [string, string, number] = ["name", kind === "product" ? "Business Partner" : "Product", string];
    const priced = (quantityName: string, dateName: string, placeName: string) => columns(name, ["price", "Unit Price", amount],
        ["currency", "Currency", string], ["quantity", quantityName, quantity], ["discount", "Discount %", number],
        ["documentNo", "Document No", string], ["date", dateName, date], ["place", placeName, string]);
    switch(tab) {
        case "price": return priced("Quantity Invoiced", "Date Invoiced", "Organization");
        case "reserved": return priced("Reserved Quantity", "Date Ordered", "Warehouse");
        case "ordered": return priced("Ordered Quantity", "Date Ordered", "Warehouse");
        case "unconfirmed": return columns(name, ["quantity", "Movement Quantity", quantity], ["date", "Movement Date", date],
            ["sales", "Sales Transaction", yesNo], ["documentNo", "Document No", string], ["warehouse", "Warehouse", string]);
        case "available": return columns(["date", "Date", date], ["onHand", "On Hand Quantity", quantity], ["partner", "Business Partner", string],
            ["ordered", "Ordered Quantity", quantity], ["reserved", "Reserved Quantity", quantity], ["locator", "Locator", string],
            ["instance", "Attribute Set Instance", string], ["documentNo", "Document No", string], ["warehouse", "Warehouse", string]);
    }
}

const toRecords = (rows: (HistoryLine | UnconfirmedLine | Record<string, string | number | null>)[]): ModelRecord[] =>
    rows.map((row, index) => ({ id: index, values: { ...row } }));

// The stock held, each row its own, then what is left after each open order in turn.
export const availableRows = (stock: StockOnHand[], orders: OpenDemand[]): Record<string, string | number | null>[] => {
    let left = stock.reduce((sum, row) => sum + row.onHand, 0);
    return [
        ...stock.map((row) => ({ ...row, date: null, partner: null, documentNo: null })),
        ...orders.map(({ date, quantity, purchase, partner, instance, documentNo, warehouse }) => {
            left += purchase ? quantity : -quantity;
            return { date, onHand: left, partner, ordered: purchase ? quantity : null, reserved: purchase ? null : quantity, locator: null,
                instance, documentNo, warehouse };
        }),
    ];
}

export const loadHistory = (tab: HistoryTab, subject: HistorySubject, warehouseId: number | undefined): Promise<ModelRecord[]> =>
    runEnvRequest<ModelRecord[]>(async (authToken) => {
        switch(tab) {
            case "price": return toRecords(await getInvoicedPrices(authToken, subject));
            case "reserved": return toRecords(await getOpenOrders(authToken, subject, true));
            case "ordered": return toRecords(await getOpenOrders(authToken, subject, false));
            case "unconfirmed": return toRecords(await getUnconfirmed(authToken, subject));
            case "available": {
                const { stock, orders } = await getAvailability(authToken, subject.id, warehouseId);
                return toRecords(availableRows(stock, orders));
            }
        }
    });

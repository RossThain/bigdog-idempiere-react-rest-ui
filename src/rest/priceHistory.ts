import {getInstanceStock} from "./attributeSets";
import {getRecordsById} from "./exportReferences";
import {readExpanded} from "./models";
import {lookupId, optionalString, toRecordValue, type RawObject} from "./raw";
import type {RecordValue} from "./types";

// What ZK's price history (InvoiceHistory) reads, as its SQL does: inactive records too, and lines of
// every document status.

// Whose history: a product's names each line's business partner, a partner's its product.
export interface HistorySubject {
    kind: "product" | "partner";
    id: number;
}

export interface HistoryLine {
    name: string;
    price: number;
    currency: string;
    quantity: number;
    discount: number;
    documentNo: string;
    date: string;
    // The invoice's organization, or the order line's warehouse.
    place: string;
}

const idIn = (record: RawObject, column: string) => lookupId(toRecordValue(record[column]));
const numberIn = (record: RawObject, column: string) => Number(record[column] ?? 0);
const nested = (record: RawObject, column: string) => (record[column] ?? {}) as RawObject;
const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date);

// One column of each record, by id.
const names = async (authToken: string, table: string, column: string, ids: (number | undefined)[]) => {
    const found = await getRecordsById(authToken, table, [column], ids.filter((id) => id !== undefined));
    return (id: number | undefined) => id === undefined ? "" : String(found.get(id)?.[column] ?? "");
}

// "AR Invoice 1000": the document type's printed name and the number.
const documentNames = async (authToken: string, headers: RawObject[]) => {
    const typeName = await names(authToken, "C_DocType", "PrintName", headers.map((header) => idIn(header, "C_DocType_ID")));
    return (header: RawObject) => `${typeName(idIn(header, "C_DocType_ID"))} ${String(header.DocumentNo ?? "")}`.trim();
}

const NAMED = { product: ["C_BPartner", "C_BPartner_ID"], partner: ["M_Product", "M_Product_ID"] } as const;

const round = (value: number, precision: number) => Number(value.toFixed(precision));

// What it was invoiced at, the newest first.
export const getInvoicedPrices = async (authToken: string, subject: HistorySubject): Promise<HistoryLine[]> => {
    const lineColumns = ["PriceActual", "PriceList", "QtyInvoiced", "M_Product_ID"];
    const headerColumns = ["DocumentNo", "DateInvoiced", "C_BPartner_ID", "C_Currency_ID", "C_DocType_ID", "AD_Org_ID"];
    const pairs = subject.kind === "product"
        ? (await readExpanded(authToken, "c_invoiceline", [...lineColumns, "C_Invoice_ID"], `C_Invoice_ID($select=${headerColumns.join(",")})`,
            `M_Product_ID eq ${subject.id}`, "C_InvoiceLine_ID")).map((line) => ({ line, header: nested(line, "C_Invoice_ID") }))
        : (await readExpanded(authToken, "c_invoice", headerColumns, `C_InvoiceLine($select=${lineColumns.join(",")})`,
            `C_BPartner_ID eq ${subject.id}`, "C_Invoice_ID")).flatMap((header) =>
            ((header.C_InvoiceLine ?? []) as RawObject[]).filter((line) => idIn(line, "M_Product_ID")).map((line) => ({ line, header })));
    const headers = pairs.map((pair) => pair.header);
    const [ table, column ] = NAMED[subject.kind];
    const [ nameOf, documentNo, orgName, currencies ] = await Promise.all([
        names(authToken, table, "Name", pairs.map(({ line, header }) => idIn(subject.kind === "product" ? header : line, column))),
        documentNames(authToken, headers),
        names(authToken, "AD_Org", "Name", headers.map((header) => idIn(header, "AD_Org_ID"))),
        getRecordsById(authToken, "C_Currency", ["ISO_Code", "StdPrecision"], headers.flatMap((header) => idIn(header, "C_Currency_ID") ?? [])),
    ]);
    return pairs.map(({ line, header }) => {
        const currency = currencies.get(idIn(header, "C_Currency_ID") ?? 0);
        const [ list, price ] = [ numberIn(line, "PriceList"), numberIn(line, "PriceActual") ];
        return {
            name: nameOf(idIn(subject.kind === "product" ? header : line, column)),
            price, currency: String(currency?.ISO_Code ?? ""), quantity: numberIn(line, "QtyInvoiced"),
            discount: list === 0 ? 0 : round((list - price) / list * 100, Number(currency?.StdPrecision ?? 2)),
            documentNo: documentNo(header), date: String(header.DateInvoiced ?? ""), place: orgName(idIn(header, "AD_Org_ID")),
        };
    }).sort((a, b) => byDate(b, a));
}

interface OpenLine {
    line: RawObject;
    order: RawObject;
}

// Order lines still holding a reservation: on a sales order stock reserved, on a purchase order ordered.
const openLines = async (authToken: string, subject: HistorySubject): Promise<OpenLine[]> =>
    (await readExpanded(authToken, "c_orderline",
        ["PriceActual", "PriceList", "QtyReserved", "Discount", "M_Product_ID", "M_Warehouse_ID", "M_AttributeSetInstance_ID", "C_Order_ID"],
        "C_Order_ID($select=DocumentNo,DateOrdered,DatePromised,IsSOTrx,C_BPartner_ID,C_Currency_ID,C_DocType_ID)",
        // A line takes its business partner from its order.
        `${subject.kind === "product" ? "M_Product_ID" : "C_BPartner_ID"} eq ${subject.id} and QtyReserved neq 0`, "C_OrderLine_ID"))
        .filter((line) => idIn(line, "M_Product_ID"))
        .map((line) => ({ line, order: nested(line, "C_Order_ID") }));

// What is reserved on sales orders, or on order from vendors, the oldest first.
export const getOpenOrders = async (authToken: string, subject: HistorySubject, sales: boolean): Promise<HistoryLine[]> => {
    const lines = (await openLines(authToken, subject)).filter(({ order }) => (order.IsSOTrx === true) === sales);
    const [ table, column ] = NAMED[subject.kind];
    const namedId = ({ line, order }: OpenLine) => idIn(subject.kind === "product" ? order : line, column);
    const [ nameOf, documentNo, warehouse, currency ] = await Promise.all([
        names(authToken, table, "Name", lines.map(namedId)),
        documentNames(authToken, lines.map(({ order }) => order)),
        names(authToken, "M_Warehouse", "Name", lines.map(({ line }) => idIn(line, "M_Warehouse_ID"))),
        names(authToken, "C_Currency", "ISO_Code", lines.map(({ order }) => idIn(order, "C_Currency_ID"))),
    ]);
    return lines.map((entry) => ({
        name: nameOf(namedId(entry)), price: numberIn(entry.line, "PriceActual"), currency: currency(idIn(entry.order, "C_Currency_ID")),
        quantity: numberIn(entry.line, "QtyReserved"), discount: numberIn(entry.line, "Discount"), documentNo: documentNo(entry.order),
        date: String(entry.order.DateOrdered ?? ""), place: warehouse(idIn(entry.line, "M_Warehouse_ID")),
    })).sort(byDate);
}

export interface UnconfirmedLine {
    name: string;
    quantity: number;
    date: string;
    sales: boolean;
    documentNo: string;
    warehouse: string;
}

// Shipped or received, and waiting for its confirmation; a shipment counts down.
export const getUnconfirmed = async (authToken: string, subject: HistorySubject): Promise<UnconfirmedLine[]> => {
    const confirms = await readExpanded(authToken, "m_inoutlineconfirm", ["M_InOutLine_ID"],
        "M_InOutLine_ID($select=M_Product_ID,MovementQty,M_InOut_ID)", "Processed eq false", "M_InOutLineConfirm_ID");
    const lines = confirms.map((confirm) => nested(confirm, "M_InOutLine_ID"))
        .filter((line) => idIn(line, "M_Product_ID") && (subject.kind === "partner" || idIn(line, "M_Product_ID") === subject.id));
    const documents = await getRecordsById(authToken, "M_InOut",
        ["DocumentNo", "MovementDate", "IsSOTrx", "C_BPartner_ID", "C_DocType_ID", "M_Warehouse_ID"], lines.flatMap((line) => idIn(line, "M_InOut_ID") ?? []));
    const shown = lines.flatMap((line) => {
        const document = documents.get(idIn(line, "M_InOut_ID") ?? 0);
        return document && (subject.kind === "product" || lookupId(document.C_BPartner_ID) === subject.id) ? [{ line, document }] : [];
    });
    const [ table, column ] = NAMED[subject.kind];
    const namedId = ({ line, document }: { line: RawObject; document: Record<string, RecordValue> }) =>
        subject.kind === "product" ? lookupId(document[column]) : idIn(line, column);
    const [ nameOf, typeName, warehouse ] = await Promise.all([
        names(authToken, table, "Name", shown.map(namedId)),
        names(authToken, "C_DocType", "PrintName", shown.map(({ document }) => lookupId(document.C_DocType_ID))),
        names(authToken, "M_Warehouse", "Name", shown.map(({ document }) => lookupId(document.M_Warehouse_ID))),
    ]);
    return shown.map((entry) => ({
        name: nameOf(namedId(entry)),
        quantity: numberIn(entry.line, "MovementQty") * (entry.document.IsSOTrx === true ? -1 : 1),
        date: String(entry.document.MovementDate ?? ""), sales: entry.document.IsSOTrx === true,
        documentNo: `${typeName(lookupId(entry.document.C_DocType_ID))} ${String(entry.document.DocumentNo ?? "")}`.trim(),
        warehouse: warehouse(lookupId(entry.document.M_Warehouse_ID)),
    })).sort((a, b) => byDate(a, b) || Number(a.sales) - Number(b.sales));
}

export interface StockOnHand {
    onHand: number;
    reserved: number;
    ordered: number;
    locator: string;
    instance: string;
    warehouse: string;
}

export interface OpenDemand {
    date: string;
    quantity: number;
    // A purchase order's adds to the stock; any other takes from it.
    purchase: boolean;
    partner: string;
    instance: string;
    documentNo: string;
    warehouse: string;
}

// What a product's availability is counted from: its stock where it may be reserved, and its open
// orders by date promised. `warehouseId` undefined for every warehouse.
export const getAvailability = async (authToken: string, productId: number, warehouseId: number | undefined):
    Promise<{ stock: StockOnHand[]; orders: OpenDemand[] }> => {
    const [ held, open ] = await Promise.all([getInstanceStock(authToken, productId), openLines(authToken, { kind: "product", id: productId })]);
    const locators = await getRecordsById(authToken, "M_Locator", ["M_LocatorType_ID"], held.map((entry) => entry.locator.id));
    const typeOf = (locatorId: number) => lookupId(locators.get(locatorId)?.M_LocatorType_ID);
    const types = await getRecordsById(authToken, "M_LocatorType", ["IsAvailableForReservation"], held.flatMap((entry) => typeOf(entry.locator.id) ?? []));
    const inWarehouse = (id: number | undefined) => warehouseId === undefined || id === warehouseId;
    // M_Storage also has reservations that are at no locator: ZK leaves them out.
    const stock = held.filter((entry) => entry.warehouseId !== undefined && inWarehouse(entry.warehouseId)
        && (entry.onHand !== 0 || entry.reserved !== 0 || entry.ordered !== 0)
        && types.get(typeOf(entry.locator.id) ?? 0)?.IsAvailableForReservation !== false);
    const lines = open.filter(({ line }) => inWarehouse(idIn(line, "M_Warehouse_ID")));
    const [ warehouse, partner, instance, documentNo, baseTypes ] = await Promise.all([
        names(authToken, "M_Warehouse", "Name", [...stock.map((entry) => entry.warehouseId), ...lines.map(({ line }) => idIn(line, "M_Warehouse_ID"))]),
        names(authToken, "C_BPartner", "Name", lines.map(({ order }) => idIn(order, "C_BPartner_ID"))),
        names(authToken, "M_AttributeSetInstance", "Description", lines.map(({ line }) => idIn(line, "M_AttributeSetInstance_ID"))),
        documentNames(authToken, lines.map(({ order }) => order)),
        getRecordsById(authToken, "C_DocType", ["DocBaseType"], lines.flatMap(({ order }) => idIn(order, "C_DocType_ID") ?? [])),
    ]);
    const isPurchase = (order: RawObject) => {
        const type = baseTypes.get(idIn(order, "C_DocType_ID") ?? 0)?.DocBaseType;
        return (typeof type === "object" ? type?.id : type) === "POO";
    };
    // As ZK's, one row for each locator and instance text.
    const rows = new Map<string, StockOnHand>();
    for(const entry of stock) {
        const key = `${entry.locator.id}:${entry.description}`;
        const row = rows.get(key) ?? { onHand: 0, reserved: 0, ordered: 0, locator: entry.locator.name, instance: entry.description, warehouse: warehouse(entry.warehouseId) };
        row.onHand += entry.onHand;
        row.reserved += entry.reserved;
        row.ordered += entry.ordered;
        rows.set(key, row);
    }
    return {
        stock: [...rows.values()].sort((a, b) => a.locator.localeCompare(b.locator)),
        orders: lines.map(({ line, order }) => ({
            date: String(order.DatePromised ?? ""), quantity: numberIn(line, "QtyReserved"), purchase: isPurchase(order),
            partner: partner(idIn(order, "C_BPartner_ID")), instance: instance(idIn(line, "M_AttributeSetInstance_ID")),
            documentNo: documentNo(order), warehouse: warehouse(idIn(line, "M_Warehouse_ID")),
        })).sort(byDate),
    };
}

// The name over the history.
export const getSubjectName = async (authToken: string, { kind, id }: HistorySubject): Promise<string> => {
    const table = kind === "product" ? "M_Product" : "C_BPartner";
    return optionalString((await getRecordsById(authToken, table, ["Name"], [id])).get(id)?.Name) ?? "";
}

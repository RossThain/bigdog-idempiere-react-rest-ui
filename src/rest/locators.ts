import {createRecord, queryModel} from "./models";
import type {Lookup, ModelRecord} from "./types";

// A warehouse location (M_Locator).
export interface Locator {
    // 0 for a new one.
    id: number;
    value: string;
    warehouse: Lookup | null;
    type: Lookup | null;
    x: string;
    y: string;
    z: string;
}

export interface WarehouseKey {
    value: string;
    // What its locators' search keys are joined with.
    separator: string;
}

const lookupOf = (record: ModelRecord, column: string): Lookup | null => {
    const value = record.values[column];
    return typeof value === "object" ? value : null;
}

const textOf = (record: ModelRecord, column: string) => String(record.values[column] ?? "");

const toLocator = (record: ModelRecord): Locator => ({
    id: record.id, value: textOf(record, "Value"), warehouse: lookupOf(record, "M_Warehouse_ID"),
    type: lookupOf(record, "M_LocatorType_ID"), x: textOf(record, "X"), y: textOf(record, "Y"), z: textOf(record, "Z"),
});

const COLUMNS = ["Value", "M_Warehouse_ID", "M_LocatorType_ID", "X", "Y", "Z"];

export const getLocator = async (authToken: string, id: number): Promise<Locator | undefined> => {
    const { records } = await queryModel(authToken, "m_locator", { select: COLUMNS, filter: [`M_Locator_ID eq ${id}`], top: 1 });
    return records[0] && toLocator(records[0]);
}

export const getWarehouseKey = async (authToken: string, id: number): Promise<WarehouseKey | undefined> => {
    const { records } = await queryModel(authToken, "m_warehouse", { select: ["Value", "Separator"],
        filter: [`M_Warehouse_ID eq ${id}`], top: 1 });
    return records[0] && { value: textOf(records[0], "Value"), separator: textOf(records[0], "Separator") };
}

// The locators that hold a product or are its own (M_Product.M_Locator_ID).
export const getProductLocatorIds = async (authToken: string, productId: number): Promise<number[]> => {
    const [ product, stock ] = await Promise.all([
        queryModel(authToken, "m_product", { select: ["M_Locator_ID"], filter: [`M_Product_ID eq ${productId}`], top: 1 }),
        queryModel(authToken, "m_storageonhand", { select: ["M_Locator_ID"], filter: [`M_Product_ID eq ${productId}`], top: 1000 }),
    ]);
    return [...new Set([...product.records, ...stock.records].map((record) => Number(lookupOf(record, "M_Locator_ID")?.id ?? 0)))]
        .filter((id) => id > 0);
}

const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;

// The warehouse's locator at this place: the one there is, else a new one, as `MLocator.get`.
export const getOrCreateLocator = async (authToken: string, locator: Locator): Promise<Locator> => {
    const warehouseId = Number(locator.warehouse?.id);
    const { records } = await queryModel(authToken, "m_locator", { select: COLUMNS, top: 1,
        filter: [`M_Warehouse_ID eq ${warehouseId} and X eq ${quoted(locator.x)} and Y eq ${quoted(locator.y)} and Z eq ${quoted(locator.z)}`] });
    if(records[0]) return toLocator(records[0]);
    const id = await createRecord(authToken, "m_locator", { M_Warehouse_ID: warehouseId, Value: locator.value,
        X: locator.x, Y: locator.y, Z: locator.z, ...(locator.type ? { M_LocatorType_ID: locator.type.id } : {}) });
    return { ...locator, id };
}

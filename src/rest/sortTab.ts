import {queryAllModels, updateRecord, type ModelValues} from "./models";
import {lookupId} from "./raw";
import type {ModelRecord, RecordValue, TabDefinition} from "./types";

// A sort tab's records, as ZK's ADSortTab reads them: those under the parent record, each in the order or not.

export interface SortItem {
    id: number;
    name: string;
    sortNo: number;
    shown: boolean;
    // Of another client, such as System's: it can't be changed.
    locked: boolean;
}

export interface SortColumns {
    table: string;
    // The order's column, and its name.
    order: string;
    orderName: string;
    // Whether a record is in the order; none: those with a number are.
    shown?: string;
}

export interface SortRecords {
    columns: SortColumns;
    items: SortItem[];
}

const nameOf = (value: RecordValue): string => typeof value === "object" && value !== null ? value.identifier : String(value ?? "");

export const toSortItems = (records: ModelRecord[], columns: SortColumns, identifiers: string[], clientId: number): SortItem[] =>
    records.map(({ id, values }) => {
        const sortNo = Number(values[columns.order] ?? 0);
        return {
            id, sortNo,
            name: identifiers.map((column) => nameOf(values[column])).filter(Boolean).join("_") || String(id),
            shown: columns.shown ? values[columns.shown] === true : sortNo !== 0,
            locked: lookupId(values.AD_Client_ID) !== clientId,
        };
    }).sort((a, b) => a.sortNo - b.sortNo || a.name.localeCompare(b.name));

export const getSortRecords = async (authToken: string, tab: TabDefinition, parentId: number | undefined, clientId: number): Promise<SortRecords> => {
    const ids = [tab.sortColumnId, tab.sortShownColumnId].filter((id) => id !== undefined);
    const found = await queryAllModels(authToken, "ad_column", {
        select: ["ColumnName", "Name", "IsParent", "IsIdentifier", "SeqNo"], orderBy: ["SeqNo", "AD_Column_ID"],
        filter: [`AD_Table_ID eq ${tab.tableId} and (IsParent eq true or IsIdentifier eq true${ids.length > 0 ? ` or AD_Column_ID in (${ids.join(",")})` : ""})`],
    });
    const text = (id: number | undefined, name: string) => {
        const value = found.find((column) => column.id === id)?.values[name];
        return typeof value === "string" ? value : undefined;
    };
    const order = text(tab.sortColumnId, "ColumnName");
    if(!order) throw new Error(`${tab.name} has no column for its order`);
    const columns: SortColumns = { table: tab.tableName.toLowerCase(), order, orderName: text(tab.sortColumnId, "Name") ?? order, shown: text(tab.sortShownColumnId, "ColumnName") };
    const names = (flag: string) => found.filter((column) => column.values[flag] === true).map((column) => String(column.values.ColumnName));
    const identifiers = names("IsIdentifier");
    // The last of them, as ZK's.
    const parent = found.filter((column) => column.values.IsParent === true && column.id !== tab.sortColumnId && column.id !== tab.sortShownColumnId).at(-1)?.values.ColumnName;
    const records = await queryAllModels(authToken, columns.table, {
        select: [...new Set(["AD_Client_ID", order, ...(columns.shown ? [columns.shown] : []), ...identifiers])],
        // Named, so that a record left out of the order by IsActive is read too.
        filter: ["(IsActive eq true or IsActive eq false)", ...(typeof parent === "string" && parentId !== undefined ? [`${parent} eq ${parentId}`] : [])],
        orderBy: [`${tab.tableName}_ID`],
    });
    return { columns, items: toSortItems(records, columns, identifiers, clientId) };
}

// What saving the order changes: those in it numbered 10, 20…, the others 0, as ZK's.
export const sortChanges = ({ columns, items }: SortRecords, chosen: number[]): { id: number; values: ModelValues }[] =>
    items.flatMap((item) => {
        const place = chosen.indexOf(item.id);
        const sortNo = (place + 1) * 10;
        const shown = place >= 0;
        if(item.locked || (item.sortNo === sortNo && item.shown === shown)) return [];
        return [{ id: item.id, values: { [columns.order]: sortNo, ...(columns.shown && { [columns.shown]: shown }) } }];
    });

export const saveSortChanges = async (authToken: string, table: string, changes: { id: number; values: ModelValues }[]): Promise<void> => {
    for(const { id, values } of changes) await updateRecord(authToken, table, id, values);
}

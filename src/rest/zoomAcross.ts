import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {queryAllModels} from "./models";
import type {RawObject} from "./raw";
import type {RecordValue} from "./types";

// A window that shows records pointing at a record, as ZK's Zoom Across lists it.
export interface ZoomAcrossTarget {
    windowId: number;
    windowName: string;
    // The OData $filter its first tab shows those records with.
    filter: string;
    count: number;
}

const idOf = (value: RecordValue | undefined): number | undefined =>
    typeof value === "object" && value !== null && typeof value.id === "number" ? value.id : undefined;

const inList = (ids: Iterable<number>) => [...new Set(ids)].join(",");

const headers = (authToken: string) => ({ "Accept": "application/json", "Authorization": "Bearer " + authToken });

// ZK's GenericZoomProvider, not detailed (as P|IsDetailedZoomAcross is off by default): every window
// the role may open whose first tab (SeqNo 10, not read only, not a sort tab, not "Used in...")
// shows a column of the record's key column name, other than a key or parent link, on a table that
// isn't a view, import or temporary table; each with how many of its records point at the record,
// counted by the window's own tab, so its where clause applies, as ZK's count does. Those with none
// are left out. AD_RelationType's targets aren't read.
export const getZoomAcrossTargets = async (authToken: string, keyColumn: string, recordId: number): Promise<ZoomAcrossTarget[]> => {
    const columns = (await queryAllModels(authToken, "ad_column", {
        select: ["AD_Table_ID", "ColumnSQL"],
        filter: [`ColumnName eq '${keyColumn}' and IsKey eq false and IsParent eq false and IsActive eq true`],
        orderBy: ["AD_Column_ID"],
    })).filter((column) => !column.values.ColumnSQL);
    const tableIds = columns.flatMap((column) => idOf(column.values.AD_Table_ID) ?? []);
    if(tableIds.length === 0) return [];
    const tables = new Map((await queryAllModels(authToken, "ad_table", {
        select: ["TableName"],
        filter: [`AD_Table_ID in (${inList(tableIds)}) and IsView eq false and IsActive eq true`],
        orderBy: ["AD_Table_ID"],
    })).filter((table) => !/^[IT]_/.test(String(table.values.TableName ?? "")))
        .map((table) => [table.id, String(table.values.TableName)]));
    if(tables.size === 0) return [];
    const tabs = (await queryAllModels(authToken, "ad_tab", {
        select: ["AD_Window_ID", "AD_Table_ID", "Name"],
        filter: [`AD_Table_ID in (${inList(tables.keys())}) and SeqNo eq 10 and IsActive eq true and IsReadOnly eq false and IsSortTab eq false`],
        orderBy: ["AD_Tab_ID"],
    })).filter((tab) => !String(tab.values.Name ?? "").startsWith("Used in"));
    if(tabs.length === 0) return [];
    const columnByTable = new Map(columns.map((column) => [idOf(column.values.AD_Table_ID), column.id]));
    const shown = new Set((await queryAllModels(authToken, "ad_field", {
        select: ["AD_Tab_ID"],
        filter: [`AD_Tab_ID in (${inList(tabs.map((tab) => tab.id))}) and AD_Column_ID in (${inList(columnByTable.values())}) and IsDisplayed eq true and IsActive eq true`],
        orderBy: ["AD_Field_ID"],
    })).flatMap((field) => idOf(field.values.AD_Tab_ID) ?? []));
    // The windows the role may open, with the slug their records are read by.
    const { data } = await HttpClient.get<{ windows?: RawObject[] }>(
        `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows?$select=Name`, { headers: headers(authToken) });
    const windows = new Map((data.windows ?? []).map((window) => [Number(window.id), window]));
    const filter = `${keyColumn} eq ${recordId}`;
    const candidates = tabs.filter((tab) => shown.has(tab.id) && windows.has(idOf(tab.values.AD_Window_ID) ?? -1));
    const seen = new Set<number>();
    const counted = await Promise.all(candidates.map(async (tab): Promise<ZoomAcrossTarget | undefined> => {
        const windowId = idOf(tab.values.AD_Window_ID)!;
        if(seen.has(windowId)) return undefined;
        seen.add(windowId);
        const window = windows.get(windowId)!;
        try {
            const { data: page } = await HttpClient.get<{ "row-count"?: number }>(
                `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows/${String(window.slug)}?$filter=${encodeURIComponent(filter)}`,
                { headers: headers(authToken) });
            return { windowId, windowName: String(window.Name ?? ""), filter, count: page["row-count"] ?? 0 };
        } catch {
            return undefined;
        }
    }));
    return counted.filter((target): target is ZoomAcrossTarget => target !== undefined && target.count > 0)
        .sort((a, b) => a.windowName.localeCompare(b.windowName));
}

import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {lookupId, type RawObject} from "./raw";

// Where a record zooms to, as iDempiere's `Env.getZoomWindowID` finds it:
//   GET /models/ad_table/{id}    the table's name, its window and its purchase (PO) window
//   GET /models/ad_window/{id}   that window's name, for its tab
// The PO window is for a record whose IsSOTrx is false. Zoom conditions (AD_ZoomCondition) aren't
// read, nor is a line's IsSOTrx taken from its header as `DB.isSOTrx` does.

const headers = (authToken: string) => ({ "Accept": "application/json", "Authorization": "Bearer " + authToken });

const modelsUrl = () => `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models`;

export interface ZoomWindow {
    windowId: number;
    windowName: string;
    // The table's key column, which holds a record's id.
    keyColumn: string;
}

// A column of one record, read as a zoom walks from a detail record up to its parent: the id the
// record's link column points to, or undefined when it has none.
export const getLinkedId = async (authToken: string, tableName: string, id: number,
                                  columnName: string): Promise<number | undefined> => {
    const { data } = await HttpClient.get<RawObject>(
        `${modelsUrl()}/${tableName.toLowerCase()}/${id}?$select=${columnName}`, { headers: headers(authToken) });
    const value = data[columnName];
    return typeof value === "number" ? value : lookupId(value);
}

// Whether a record is a sales one, from its IsSOTrx; undefined when its table has none.
export const getRecordIsSOTrx = async (authToken: string, tableName: string, id: number): Promise<boolean | undefined> => {
    try {
        const { data } = await HttpClient.get<RawObject>(
            `${modelsUrl()}/${tableName.toLowerCase()}/${id}?$select=IsSOTrx`, { headers: headers(authToken) });
        return typeof data.IsSOTrx === "boolean" ? data.IsSOTrx : undefined;
    } catch {
        return undefined;
    }
}

// The windows the login role may open: `GET /windows` lists only those (`MRole.getWindowAccess`).
export const getAccessibleWindows = async (authToken: string): Promise<Set<number>> => {
    const { data } = await HttpClient.get<{ windows?: RawObject[] }>(
        `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows?$select=Name`, { headers: headers(authToken) });
    return new Set((data.windows ?? []).map((window) => Number(window.id)));
}

// A table's window and its purchase window, those it has.
export const getTableWindows = async (authToken: string, tableId: number): Promise<number[]> => {
    const { data: table } = await HttpClient.get<RawObject>(
        `${modelsUrl()}/ad_table/${tableId}?$select=AD_Window_ID,PO_Window_ID`, { headers: headers(authToken) });
    return [lookupId(table.AD_Window_ID), lookupId(table.PO_Window_ID)].filter((id) => id !== undefined);
}

// The window a record of this table opens in, or undefined when the table has none. `isSOTrx`
// is asked only when the table has a purchase window to choose between. A reference's own window
// (`windowId`) is opened in place of the table's, and then there is no choice, as in
// `MLookupFactory`.
export const getZoomWindow = async (authToken: string, tableId: number, isSOTrx: (tableName: string) => Promise<boolean>,
                                    windowId?: number): Promise<ZoomWindow | undefined> => {
    const { data: table } = await HttpClient.get<RawObject>(
        `${modelsUrl()}/ad_table/${tableId}?$select=TableName,AD_Window_ID,PO_Window_ID`, { headers: headers(authToken) });
    const tableName = String(table.TableName ?? "");
    const purchaseWindow = windowId === undefined ? lookupId(table.PO_Window_ID) : undefined;
    const opened = windowId
        ?? (purchaseWindow !== undefined && !(await isSOTrx(tableName)) ? purchaseWindow : lookupId(table.AD_Window_ID));
    if(opened === undefined) return undefined;
    const { data: window } = await HttpClient.get<RawObject>(
        `${modelsUrl()}/ad_window/${opened}?$select=Name`, { headers: headers(authToken) });
    return { windowId: opened, windowName: String(window.Name ?? ""), keyColumn: tableName + "_ID" };
}

// A window's name, as its menu entry would show it.
export const getWindowName = async (authToken: string, windowId: number): Promise<string> => {
    const { data: window } = await HttpClient.get<RawObject>(
        `${modelsUrl()}/ad_window/${windowId}?$select=Name`, { headers: headers(authToken) });
    return String(window.Name ?? "");
}

// A window by its name, as ZK finds its Workflow Process window; undefined when there is none.
export const getWindowIdByName = async (authToken: string, name: string): Promise<number | undefined> => {
    const { data } = await HttpClient.get<{ records?: RawObject[] }>(
        `${modelsUrl()}/ad_window?$select=Name&$filter=${encodeURIComponent(`Name eq '${name}'`)}`, { headers: headers(authToken) });
    const id = data.records?.[0]?.id;
    return typeof id === "number" ? id : undefined;
}

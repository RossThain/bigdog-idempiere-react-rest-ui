import {HttpClient, iRestConfig} from "idempiere-rest-client";
import type {ModelRecord, RecordValue, TabDefinition} from "./types";
import {ACTIVE_OR_NOT, queryModel} from "./models";
import {type RawObject, toRecordValue} from "./raw";

// A tab's records through the windows endpoints, which read them as the window does (`GridTab`):
// the tab's where clause and order, its link to the parent record, and only the fields shown.
//
//   GET /windows/{window}                                    the first tab's records
//   GET /windows/{window}/tabs/{tab}/{id}/{childTab}         a child tab's records under one record
//
// Both take `$filter` (as the models endpoints do), `$sort_column` (`!` before it sorts
// descending) and `$page_no`, counted from 0. A page is 100 records. The server loads the whole tab
// to page and sort it, and returns no records when the tab has more than its maximum (AD_Tab or
// AD_Role MaxQueryRecords): filter first.

export interface TabQuery {
    filter?: string;
    sortColumn?: string;
    descending?: boolean;
    // From 0.
    pageNo?: number;
}

export interface RecordPage {
    records: ModelRecord[];
    rowCount: number;
    pageCount: number;
    // From 0.
    pageNo: number;
    pageSize: number;
    // The first of `records`' place in all the records the query finds, from 0.
    start: number;
}

// The record above a child tab's records: its tab and id.
export interface ParentRecord {
    tabSlug: string;
    recordId: number;
}

export interface RawRecordPage {
    "page-count"?: number;
    "page-size"?: number;
    "page-number"?: number;
    "row-count"?: number;
    "window-records"?: RawObject[];
    "childtab-records"?: RawObject[];
}

// The first tab's records when `parent` is not given, else the records of `tabSlug` under it.
// `keyColumnName` is the tab's key: the server gives it only as `id`, and logic reads it by name.
export const getTabRecords = async (authToken: string, windowSlug: string, tabSlug: string,
                                    keyColumnName: string | undefined, parent: ParentRecord | undefined,
                                    query: TabQuery = {}): Promise<RecordPage> => {
    const path = parent
        ? `/windows/${windowSlug}/tabs/${parent.tabSlug}/${parent.recordId}/${tabSlug}`
        : `/windows/${windowSlug}`;
    const params = new URLSearchParams();
    if(query.filter) params.set("$filter", query.filter);
    if(query.sortColumn) params.set("$sort_column", (query.descending ? "!" : "") + query.sortColumn);
    if(query.pageNo) params.set("$page_no", String(query.pageNo));
    // Spaces as %20: URLSearchParams writes "+", which a path-style decoder keeps.
    const search = params.toString() ? "?" + params.toString().replaceAll("+", "%20") : "";
    const { data } = await HttpClient.get<RawRecordPage>(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}${path}${search}`, {
        headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
    });
    return toRecordPage(data, keyColumnName);
}

// The windows endpoints leave out every field the tab doesn't show (AD_Field.IsDisplayed = N), such
// as Processed, Processing and often IsActive, which the editable rules and logic need: ZK has every
// column in its context. They are read for the same records from `/models/{table}` and added. If
// that read fails the records are returned as they were.
export const addHiddenValues = async (authToken: string, tab: TabDefinition, records: ModelRecord[]): Promise<ModelRecord[]> => {
    const hidden = tab.fields
        .filter((field) => !field.displayed && !field.virtual && !field.encrypted)
        .map((field) => field.columnName);
    try {
        return await addModelValues(authToken, tab, records, hidden);
    } catch {
        return records;
    }
}

// Those columns of the records from `/models/{table}`, under what the records already have.
export const addModelValues = async (authToken: string, tab: TabDefinition, records: ModelRecord[],
                                     columns: string[]): Promise<ModelRecord[]> => {
    if(!tab.keyColumnName || !tab.tableName || columns.length === 0 || records.length === 0) return records;
    const ids = `${tab.keyColumnName} in (${records.map((record) => record.id).join(",")})`;
    const { records: models } = await queryModel(authToken, tab.tableName.toLowerCase(), {
        filter: [tab.fields.some((field) => field.columnName === "IsActive") ? `${ids} and ${ACTIVE_OR_NOT}` : ids],
        select: columns,
        top: records.length,
    });
    const byId = new Map(models.map((model) => [model.id, model.values]));
    return records.map((record) => ({ ...record, values: { ...byId.get(record.id), ...record.values } }));
}

const NOT_VALUES = new Set(["id", "uid", "slug", "model-name"]);

export const toRecordPage = (raw: RawRecordPage, keyColumnName?: string): RecordPage => {
    const records = (raw["window-records"] ?? raw["childtab-records"] ?? [])
        .map((record) => toWindowRecord(record, keyColumnName));
    return {
        records,
        rowCount: raw["row-count"] ?? records.length,
        pageCount: raw["page-count"] ?? 1,
        pageNo: raw["page-number"] ?? 0,
        pageSize: raw["page-size"] ?? records.length,
        start: (raw["page-number"] ?? 0) * (raw["page-size"] ?? 0),
    };
}

// A field left out is empty, or not shown for this record. The key is put back under its name.
export const toWindowRecord = (raw: RawObject, keyColumnName?: string): ModelRecord => {
    const values: Record<string, RecordValue> = {};
    for(const [column, value] of Object.entries(raw)) {
        if(!NOT_VALUES.has(column)) values[column] = toRecordValue(value);
    }
    if(keyColumnName && typeof raw.id === "number") values[keyColumnName] = raw.id;
    return { id: raw.id as number, uid: raw.uid as string | undefined, values };
}

// Writing a record goes through the same window code as ZK (`GridTab.setValue`, then the field's
// callouts, then `dataSave`). With `save` false it is a dry run: the server applies the values, runs
// the callouts and gives the record back as they left it, then rolls everything back. A new record
// sent empty comes back with its defaults.
//
//   PUT    /windows/{window}/tabs/{tab}/{id}                       change a record
//   POST   /windows/{window}                                       a new record in the first tab
//   POST   /windows/{window}/tabs/{tab}/{id}/{childTab}            a new record under a parent
//   DELETE /windows/{window}/tabs/{tab}/{id}

// Values as the server reads them: a lookup by its id, an image with its content too.
export type JsonValues = Record<string, string | number | boolean | null | { id: number | string; data: string }>;

const toJsonValue = (value: RecordValue): JsonValues[string] => {
    if(typeof value !== "object" || value === null) return value;
    return value.data === undefined ? value.id : { id: value.id, data: value.data };
}

export const toJsonValues = (values: Record<string, RecordValue>): JsonValues =>
    Object.fromEntries(Object.entries(values).map(([column, value]) => [column, toJsonValue(value)]));

// Where a record is written: an existing one by its tab and id, or a new one in a tab, under its
// parent record unless it is the first tab.
export type RecordTarget =
    | { tabSlug: string; recordId: number }
    | { tabSlug: string; parent?: ParentRecord };

export const writeTabRecord = async (authToken: string, windowSlug: string, target: RecordTarget,
                                     values: Record<string, RecordValue>, save: boolean,
                                     keyColumnName?: string, docAction?: string): Promise<ModelRecord> => {
    const base = `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows/${windowSlug}`;
    const query = save ? "" : "?$save=false";
    const headers = { "Accept": "application/json", "Content-Type": "application/json", "Authorization": "Bearer " + authToken };
    // "doc-action": the server saves, then runs the action through the document's workflow.
    const body = docAction ? { ...toJsonValues(values), "doc-action": docAction } : toJsonValues(values);
    let data: RawObject;
    if("recordId" in target) {
        ({ data } = await HttpClient.put<RawObject>(`${base}/tabs/${target.tabSlug}/${target.recordId}${query}`, body, { headers }));
    } else if(target.parent) {
        const { tabSlug, recordId } = target.parent;
        ({ data } = await HttpClient.post<RawObject>(`${base}/tabs/${tabSlug}/${recordId}/${target.tabSlug}${query}`, body, { headers }));
    } else {
        ({ data } = await HttpClient.post<RawObject>(`${base}${query}`, body, { headers }));
    }
    return toWindowRecord(data, keyColumnName);
}

// One record of a tab, read again (`GET /windows/{window}/tabs/{tab}/{id}`).
export const getTabRecord = async (authToken: string, windowSlug: string, tabSlug: string, recordId: number,
                                   keyColumnName?: string): Promise<ModelRecord> => {
    const { data } = await HttpClient.get<RawObject>(
        `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows/${windowSlug}/tabs/${tabSlug}/${recordId}`, {
            headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
        });
    return toWindowRecord(data, keyColumnName);
}

export const deleteTabRecord = async (authToken: string, windowSlug: string, tabSlug: string, recordId: number): Promise<void> => {
    await HttpClient.delete(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows/${windowSlug}/tabs/${tabSlug}/${recordId}`, {
        headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
    });
}

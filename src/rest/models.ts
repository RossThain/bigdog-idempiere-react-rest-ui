import idempiere, {HttpClient, iRestConfig} from "idempiere-rest-client";
import type {ModelPage, ModelRecord, RecordValue} from "./types";
import {type RawObject, toRecordValue} from "./raw";

export interface RawModelPage {
    "row-count"?: number;
    records?: RawObject[];
}

export interface ModelQuery {
    select?: string[];
    filter?: string[];
    orderBy?: string[];
    top?: number;
    skip?: number;
}

// `/models` leaves out inactive records unless the filter names IsActive.
export const ACTIVE_OR_NOT = "(IsActive eq true or IsActive eq false)";

const NOT_VALUES = new Set(["id", "uid", "model-name"]);

const toModelRecord = (raw: RawObject): ModelRecord => {
    const values: Record<string, RecordValue> = {};
    for(const [column, value] of Object.entries(raw)) {
        if(!NOT_VALUES.has(column)) values[column] = toRecordValue(value);
    }
    return { id: raw.id as number, uid: raw.uid as string | undefined, values };
}

export const queryModel = async (authToken: string, table: string, query: ModelQuery = {}): Promise<ModelPage> => {
    const builder = idempiere.model(table).authToken(authToken);
    if(query.select?.length) builder.select(...query.select);
    if(query.filter?.length) builder.filter(...query.filter);
    if(query.orderBy?.length) builder.orderBy(...query.orderBy);
    if(query.top) builder.top(query.top);
    if(query.skip) builder.skip(query.skip);

    const { data } = await builder.get<RawModelPage>();
    return toModelPage(data);
}

export const toModelPage = (raw: RawModelPage): ModelPage => {
    const records = (raw.records ?? []).map(toModelRecord);
    return { rowCount: raw["row-count"] ?? records.length, records };
}

// How many records of a table the filter matches (the page's row count of one record).
export const countModels = async (authToken: string, table: string, filter: string): Promise<number> =>
    (await queryModel(authToken, table, { select: ["Updated"], filter: [filter], top: 1 })).rowCount;

const PAGE_SIZE = 1000;
const PAGES_AT_ONCE = 4;

// Every record the query matches, page after page. Paging needs a stable order, so `orderBy` is
// required.
export const queryAllModels = async (authToken: string, table: string,
                                     query: Omit<ModelQuery, "top" | "skip"> & { orderBy: string[] }): Promise<ModelRecord[]> => {
    const builder = idempiere.model(table).authToken(authToken).orderBy(...query.orderBy);
    if(query.select?.length) builder.select(...query.select);
    if(query.filter?.length) builder.filter(...query.filter);
    const records = await builder.getAll<RawObject>(PAGE_SIZE);
    return records.map(toModelRecord);
}

// A column of the record a foreign key points to, as title logic's `@Column<SubColumn>@` reads.
export interface ReferencedColumn {
    column: string;
    subColumn: string;
}

// The referenced columns' values for one record, by "Column<SubColumn>": one request, each key
// expanded to the columns read from it. A key with no record reads as null.
export const getReferencedValues = async (authToken: string, table: string, id: number,
                                          references: ReferencedColumn[]): Promise<Record<string, RecordValue>> => {
    const subColumns = new Map<string, Set<string>>();
    for(const { column, subColumn } of references) subColumns.set(column, (subColumns.get(column) ?? new Set()).add(subColumn));
    const params = new URLSearchParams({
        "$select": [...subColumns.keys()].join(","),
        "$expand": [...subColumns].map(([column, subs]) => `${column}($select=${[...subs].join(",")})`).join(","),
    });
    const search = params.toString().replaceAll("+", "%20");
    const { data } = await HttpClient.get<RawObject>(
        `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${table.toLowerCase()}/${id}?${search}`,
        { headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken } });
    return toReferencedValues(data, references);
}

// The response's names can differ in case from the dictionary's, so they are matched ignoring it.
const valueOf = (raw: RawObject, name: string): unknown =>
    Object.entries(raw).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];

export const toReferencedValues = (raw: RawObject, references: ReferencedColumn[]): Record<string, RecordValue> => {
    const values: Record<string, RecordValue> = {};
    for(const { column, subColumn } of references) {
        const referenced = valueOf(raw, column);
        values[`${column}<${subColumn}>`] = referenced !== null && typeof referenced === "object"
            ? toRecordValue(valueOf(referenced as RawObject, subColumn)) : null;
    }
    return values;
}

// Values by column name; a lookup is given by its id.
export type ModelValues = Record<string, string | number | boolean | null>;

export const createRecord = async (authToken: string, table: string, values: ModelValues): Promise<number> => {
    const { data } = await idempiere.model(table).authToken(authToken).post<RawObject>(values);
    return data.id as number;
}

export const updateRecord = async (authToken: string, table: string, id: number, values: ModelValues): Promise<void> => {
    await idempiere.model(table).authToken(authToken).id(id).put(values);
}

export const deleteRecord = async (authToken: string, table: string, id: number): Promise<void> => {
    await HttpClient.delete(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${table}/${id}`,
        { headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken } });
}

// A record of a table with no single key column (AD_Record_Access...) goes by its UUID.
export const updateRecordByUid = async (authToken: string, table: string, uid: string, values: ModelValues): Promise<void> => {
    await HttpClient.put(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${table}/${uid}`, values,
        { headers: { "Accept": "application/json", "Content-Type": "application/json", "Authorization": "Bearer " + authToken } });
}

export const deleteRecordByUid = async (authToken: string, table: string, uid: string): Promise<void> => {
    await HttpClient.delete(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${table}/${uid}`,
        { headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken } });
}

// Every record the filter matches, as the server sends them, each with the record a key points to or
// with its own lines (`expand`: "C_Invoice_ID($select=DocumentNo)"). `orderBy` has to be unique.
export const readExpanded = async (authToken: string, table: string, select: string[], expand: string, filter: string,
                                   orderBy: string): Promise<RawObject[]> => {
    const readPage = async (skip: number) => {
        const params = new URLSearchParams({ "$select": select.join(","), "$expand": expand, "$filter": `${filter} and ${ACTIVE_OR_NOT}`,
            "$orderby": orderBy, "$top": String(PAGE_SIZE), "$skip": String(skip) });
        const { data } = await HttpClient.get<RawModelPage>(
            `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${table}?${params.toString().replaceAll("+", "%20")}`,
            { headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken } });
        return { records: data.records ?? [], total: data["row-count"] ?? 0 };
    };
    const first = await readPage(0);
    const pages = [first.records];
    // The rest a few at a time: a much sold product has tens of thousands of invoice lines.
    for(let next = first.records.length; first.records.length > 0 && next < first.total; next += PAGES_AT_ONCE * first.records.length) {
        const skips = Array.from({ length: PAGES_AT_ONCE }, (_, index) => next + index * first.records.length).filter((skip) => skip < first.total);
        pages.push(...(await Promise.all(skips.map(readPage))).map((page) => page.records));
    }
    return pages.flat();
}

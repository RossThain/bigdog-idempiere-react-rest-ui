import {HttpClient, iRestConfig} from "idempiere-rest-client";
import type {InfoColumn, InfoDefinition, ModelRecord} from "./types";
import {lookupId, optionalString, type RawObject, toLookup, toRecordValue} from "./raw";
import {queryModel} from "./models";
import {getGeneralInfoRecords} from "./generalInfo";

// Info windows (AD_InfoWindow), as ZK's InfoWindow searches them:
//   GET /infos?$filter=AD_InfoWindow_ID eq …   the info window, if the role may open it
//   GET /infos/{slug}/columns                  its AD_InfoColumn rows
//   GET /infos/{slug}?$parameters={…}&$page_no  its records: `$parameters` is JSON of the criteria
//                                              by column name, compared by each column's query
//                                              operator ("Like" adds the trailing %); `$page_no`
//                                              counts from 1, 100 records a page; `$orderby`
//                                              is "<column> desc", by a displayed column
// The columns come without per-role customisation, and the server applies no range criteria.

const headers = (authToken: string) => ({ "Accept": "application/json", "Authorization": "Bearer " + authToken });

const infosUrl = () => `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/infos`;

export const INFO_PAGE_SIZE = 100;

export const getInfoDefinition = async (authToken: string, infoWindowId: number): Promise<InfoDefinition> => {
    const query = new URLSearchParams({ "$filter": `AD_InfoWindow_ID eq ${infoWindowId}` });
    const { data: list } = await HttpClient.get<{ infowindows?: RawObject[] }>(
        `${infosUrl()}?${query.toString().replaceAll("+", "%20")}`, { headers: headers(authToken) });
    const window = list.infowindows?.[0];
    if(!window?.slug) throw new Error(`No info window ${infoWindowId}, or no access to it`);
    const { data } = await HttpClient.get<{ infowindowcolumns?: RawObject[] }>(
        `${infosUrl()}/${String(window.slug)}/columns`, { headers: headers(authToken) });
    return toInfoDefinition(window, data.infowindowcolumns ?? []);
}

// The info window a search field opens for its table, as ZK's `MInfoWindow.get(tableName)` picks
// it: the reference's own (AD_Ref_Table.AD_InfoWindow_ID) when the role may open it, else the
// table's valid info windows by client, organization and IsDefault, newest first. `/infos` lists
// only those the role may open. Undefined when there is none.
export const getLookupInfoWindowId = async (authToken: string, tableId: number,
                                            referenceInfoWindowId?: number): Promise<number | undefined> => {
    const query = new URLSearchParams({ "$filter": `AD_Table_ID eq ${tableId}` });
    const { data } = await HttpClient.get<{ infowindows?: RawObject[] }>(
        `${infosUrl()}?${query.toString().replaceAll("+", "%20")}`, { headers: headers(authToken) });
    return pickLookupInfoWindow(data.infowindows ?? [], referenceInfoWindowId);
}

// Plain choice, so it can be tested on saved responses.
export const pickLookupInfoWindow = (windows: RawObject[], referenceInfoWindowId?: number): number | undefined => {
    const valid = windows.filter((window) => window.IsValid !== false && window.IsActive !== false);
    if(referenceInfoWindowId && valid.some((window) => window.id === referenceInfoWindowId)) return referenceInfoWindowId;
    const rank = (window: RawObject) => [lookupId(window.AD_Client_ID) ?? 0, lookupId(window.AD_Org_ID) ?? 0,
        window.IsDefault === true ? 1 : 0, window.id as number];
    const sorted = [...valid].sort((a, b) => {
        const [ ra, rb ] = [ rank(a), rank(b) ];
        for(let i = 0; i < ra.length; i++) if(ra[i] !== rb[i]) return rb[i] - ra[i];
        return 0;
    });
    return sorted[0]?.id as number | undefined;
}

// Plain conversion, so it can be tested on saved responses.
export const toInfoDefinition = (window: RawObject, rawColumns: RawObject[]): InfoDefinition => {
    const columns = rawColumns.filter((raw) => raw.IsActive !== false).map(toInfoColumn);
    const bySeqNo = (a: InfoColumn, b: InfoColumn) => a.seqNo - b.seqNo;
    // By SeqNoSelection, 0 first, then SeqNo, as ZK's InfoWindow groups the criteria in a TreeMap.
    const selection = (column: InfoColumn) => column.seqNoSelection;
    return {
        id: window.id as number,
        slug: String(window.slug ?? ""),
        name: String(window.Name ?? ""),
        description: optionalString(window.Description),
        help: optionalString(window.Help),
        tableId: lookupId(window.AD_Table_ID) ?? 0,
        windowId: lookupId(window.AD_Window_ID),
        purchaseWindowId: lookupId(window.PO_Window_ID),
        criteria: columns.filter((column) => column.selectionColumn)
            .sort((a, b) => selection(a) - selection(b) || bySeqNo(a, b)),
        columns: columns.filter((column) => column.displayed).sort(bySeqNo),
        orderBy: ownOrder(optionalString(window.OrderByClause), rawColumns),
    };
}

export const toInfoColumn = (raw: RawObject): InfoColumn => ({
    id: raw.id as number,
    columnId: raw.id as number,
    columnName: String(raw.ColumnName ?? ""),
    name: String(raw.Name ?? ""),
    description: optionalString(raw.Description),
    help: optionalString(raw.Help),
    displayType: lookupId(raw.AD_Reference_ID) ?? 0,
    referenceValueId: lookupId(raw.AD_Reference_Value_ID),
    validationRuleId: lookupId(raw.AD_Val_Rule_ID),
    seqNo: typeof raw.SeqNo === "number" ? raw.SeqNo : 0,
    seqNoGrid: typeof raw.SeqNo === "number" ? raw.SeqNo : 0,
    displayed: raw.IsDisplayed === true,
    displayedGrid: raw.IsDisplayed === true,
    sameLine: false,
    xPosition: 0,
    columnSpan: 0,
    numLines: 0,
    collapsedByDefault: false,
    advanced: false,
    readOnly: false,
    updateable: true,
    alwaysUpdateable: false,
    mandatory: raw.IsMandatory === true,
    key: false,
    parent: false,
    identifier: raw.IsIdentifier === true,
    encrypted: false,
    virtual: false,
    displayLogic: String(raw.DisplayLogic ?? ""),
    readOnlyLogic: "",
    mandatoryLogic: "",
    alwaysUpdatableLogic: "",
    defaultValue: String(raw.DefaultValue ?? ""),
    callout: "",
    fieldLength: 0,
    heading: false,
    fieldOnly: false,
    toolbarButton: "N",
    selectionColumn: raw.IsQueryCriteria === true,
    seqNoSelection: typeof raw.SeqNoSelection === "number" ? raw.SeqNoSelection : 0,
    queryOperator: String(toLookup(raw.QueryOperator)?.id ?? raw.QueryOperator ?? "="),
});

// What to search an info window by, and how to sort what it finds.
export interface InfoQuery {
    criteria: Record<string, string | number | boolean>;
    sortColumn?: string;
    descending?: boolean;
    // `$orderby` terms, in place of the sort column.
    orderBy?: string[];
}

export interface InfoPage {
    records: ModelRecord[];
    // From 1.
    pageNo: number;
    hasNextPage: boolean;
    // How many there are in all, where the server says: `/infos` doesn't.
    total?: number;
}

// One page of an info window's records for these criteria. A record's id is its place in the
// results, as the server gives no key.
export const getInfoRecords = async (authToken: string, definition: InfoDefinition, search: InfoQuery,
                                     pageNo: number): Promise<InfoPage> => {
    if(definition.general) return getGeneralInfoRecords(authToken, definition, search, pageNo);
    const query = new URLSearchParams({ "$parameters": JSON.stringify(search.criteria), "$page_no": String(pageNo) });
    if(search.orderBy?.length) query.set("$orderby", search.orderBy.join(","));
    else if(search.sortColumn) query.set("$orderby", search.sortColumn + (search.descending ? " desc" : ""));
    const response = await HttpClient.get<{ "infowindow-records"?: RawObject[] }>(
        `${infosUrl()}/${definition.slug}?${query.toString().replaceAll("+", "%20")}`, { headers: headers(authToken) });
    return toInfoPage(response.data["infowindow-records"] ?? [], pageNo,
        (response as { headers?: Record<string, string> }).headers?.["x-next-page"]);
}

export const toInfoPage = (raw: RawObject[], pageNo: number, nextPage: string | undefined): InfoPage => ({
    records: raw.map((record, index) => ({
        id: (pageNo - 1) * INFO_PAGE_SIZE + index,
        values: Object.fromEntries(Object.entries(record).map(([ name, value ]) => [name, toRecordValue(value)])),
    })),
    pageNo,
    // Without the header (a client that hides it), a full page may have more after it.
    hasNextPage: nextPage !== undefined ? nextPage !== "" : raw.length >= INFO_PAGE_SIZE,
});

export interface DashboardInfoWindow {
    id: number;
    name: string;
    // ZK's icon for it, e.g. "InfoBPartner16.png" (`/infos` leaves it out, so it is read apart).
    imageUrl?: string;
}

// The info windows ZK's Views gadget (`DPViews`) lists: those shown in the dashboard, by SeqNo.
// `/infos` lists only those the role may open; ZK lists every one and checks when it opens. The
// per-user changes (AD_UserDef_Info) aren't read.
export const getDashboardInfoWindows = async (authToken: string): Promise<DashboardInfoWindow[]> => {
    const [ { data }, images ] = await Promise.all([
        HttpClient.get<{ infowindows?: RawObject[] }>(infosUrl(), { headers: headers(authToken) }),
        queryModel(authToken, "ad_infowindow", { select: ["ImageURL"], filter: ["ImageURL neq null"] })
            .then((page) => page.records, () => []),
    ]);
    const imageOf = new Map(images.map((record) => [record.id, optionalString(record.values.ImageURL)]));
    return (data.infowindows ?? [])
        .filter((window) => window.IsShowInDashboard === true && window.IsValid !== false)
        .sort((a, b) => Number(a.SeqNo ?? 0) - Number(b.SeqNo ?? 0))
        .map((window) => ({ id: window.id as number, name: String(window.Name ?? "").trim(),
            imageUrl: imageOf.get(window.id as number) }));
}

// Every record a search finds, a page at a time as the server gives them. Rows that tie in the order
// can come in another order on the next page, so one is given twice and another never: past one page,
// the order goes on through every shown column, so only rows that show the same can tie.
export const getAllInfoRecords = async (authToken: string, definition: InfoDefinition, search: InfoQuery): Promise<ModelRecord[]> => {
    const only = await getInfoRecords(authToken, definition, search, 1);
    if(!only.hasNextPage) return only.records;
    const orderBy = fullOrder(definition, search);
    const records: ModelRecord[] = [];
    for(let pageNo = 1; ; pageNo++) {
        const page = await getInfoRecords(authToken, definition, { ...search, orderBy }, pageNo);
        records.push(...page.records);
        if(!page.hasNextPage || page.records.length === 0) return records;
    }
}

// The search's own sort, else the info window's, then every other shown column.
export const fullOrder = (definition: InfoDefinition, search: InfoQuery): string[] => {
    const first = search.sortColumn ? [search.sortColumn + (search.descending ? " desc" : "")] : definition.orderBy;
    const sorted = new Set(first.map((term) => term.split(" ")[0]));
    return [...first, ...definition.columns.map((column) => column.columnName).filter((name) => !sorted.has(name))];
}

// The info window's OrderByClause ("bp.Value DESC") as `$orderby` terms, which name shown columns: up
// to the first that isn't one.
const ownOrder = (clause: string | undefined, rawColumns: RawObject[]): string[] => {
    const terms: string[] = [];
    for(const part of (clause ?? "").split(",")) {
        const [ , expression, direction ] = /^\s*(.*?)(?:\s+(asc|desc))?\s*$/i.exec(part) ?? [];
        const column = rawColumns.find((raw) => raw.IsActive !== false && raw.IsDisplayed === true
            && String(raw.SelectClause ?? "").replace(/\s+as\s+\S+\s*$/i, "").trim().toLowerCase() === expression?.toLowerCase());
        if(!expression || !column) break;
        terms.push(String(column.ColumnName) + (direction?.toLowerCase() === "desc" ? " desc" : ""));
    }
    return terms;
}

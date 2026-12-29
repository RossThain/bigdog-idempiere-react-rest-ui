import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {queryModel} from "./models";
import {lookupId, optionalString, type RawObject} from "./raw";
import type {RawWindows} from "./window";
import {getSysConfigValue} from "./sysConfig";
import type {RecordValue} from "./types";
import {identifierColumns, toLookupChoices, type LookupSource} from "./lookups";

// ZK's record search (the global search's Search tab, `DocumentSearchController` with core's
// `DefaultSQLSearchProvider`), read from AD_SearchDefinition:
//   GET /models/ad_searchdefinition         the definitions
//   GET /models/ad_table, /models/ad_column  their tables and columns, and which have IsSOTrx
//   GET /windows?$filter=AD_Window_ID in …   their windows the role may open
//   GET /models/{table}?$filter=…            the records, per definition and window
// A definition of type Query is SQL the server runs, and so is a table definition's Query: REST
// can run neither, so those definitions are left out.

export interface SearchWindow {
    windowId: number;
    windowName: string;
    // AD_Window.IsSOTrx: the side the window opens with, as ZK's zoom opens it.
    isSOTrx: boolean;
    // The records this window shows, when the table is split by IsSOTrx (or C_Payment's IsReceipt).
    soTrx?: { column: string; value: boolean };
}

export interface SearchDefinition {
    id: number;
    name: string;
    transactionCode?: string;
    // "I": the text's digits are a number the column must equal; "S": the column starts with it.
    dataType: string;
    tableId: number;
    tableName: string;
    columnName: string;
    windows: SearchWindow[];
}

// Codes and names of every definition, for ZK's guide shown with nothing typed; and the ones it can search.
export interface SearchDefinitions {
    guide: { transactionCode: string; name: string }[];
    searchable: SearchDefinition[];
}

const headers = (authToken: string) => ({ "Accept": "application/json", "Authorization": "Bearer " + authToken });

const inList = (ids: Iterable<number>) => [...new Set(ids)].join(",");

// A list column's code: `/models` gives a list value as a lookup, its id the code.
const listCode = (value: RecordValue | undefined): string | undefined =>
    typeof value === "object" && value !== null ? String(value.id) : typeof value === "string" ? value : undefined;

export const getSearchDefinitions = async (authToken: string): Promise<SearchDefinitions> => {
    const { records } = await queryModel(authToken, "ad_searchdefinition", {
        select: ["Name", "TransactionCode", "SearchType", "DataType", "AD_Table_ID", "AD_Column_ID",
            "AD_Window_ID", "PO_Window_ID", "Query"],
        filter: ["IsActive eq true"],
        orderBy: ["TransactionCode", "Name"],
    });
    const guide = records.flatMap((record) => {
        const code = optionalString(record.values.TransactionCode);
        return code ? [{ transactionCode: code, name: String(record.values.Name ?? "") }] : [];
    });
    const usable = records.filter((record) => listCode(record.values.SearchType) === "T" && !optionalString(record.values.Query)
        && lookupId(record.values.AD_Table_ID) !== undefined && lookupId(record.values.AD_Column_ID) !== undefined);
    if(usable.length === 0) return { guide, searchable: [] };

    const tableIds = usable.map((record) => lookupId(record.values.AD_Table_ID)!);
    const columnIds = usable.map((record) => lookupId(record.values.AD_Column_ID)!);
    const windowIds = usable.flatMap((record) =>
        [lookupId(record.values.AD_Window_ID), lookupId(record.values.PO_Window_ID)].filter((id): id is number => !!id));
    const [ tables, columns, soColumns, windows ] = await Promise.all([
        queryModel(authToken, "ad_table", { select: ["TableName"], filter: [`AD_Table_ID in (${inList(tableIds)})`] }),
        queryModel(authToken, "ad_column", { select: ["ColumnName"], filter: [`AD_Column_ID in (${inList(columnIds)})`] }),
        queryModel(authToken, "ad_column", { select: ["AD_Table_ID", "ColumnName"],
            filter: [`AD_Table_ID in (${inList(tableIds)}) and ColumnName in ('IsSOTrx','IsReceipt')`] }),
        windowIds.length === 0 ? { windows: [] } : HttpClient.get<RawWindows>(
            `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows?${new URLSearchParams({
                "$filter": `AD_Window_ID in (${inList(windowIds)})`, "$select": "Name,IsSOTrx" })}`,
            { headers: headers(authToken) }).then(({ data }) => data),
    ]);
    const tableName = new Map(tables.records.map((record) => [record.id, String(record.values.TableName)]));
    const columnName = new Map(columns.records.map((record) => [record.id, String(record.values.ColumnName)]));
    // Only the windows the role may open come back, as ZK checks `MRole.getWindowAccess`.
    const windowName = new Map((windows.windows ?? []).map((window: RawObject) =>
        [Number(window.id), String(window.Name ?? "")]));
    const windowSOTrx = new Map((windows.windows ?? []).map((window: RawObject) =>
        [Number(window.id), window.IsSOTrx !== false]));

    const searchable = usable.flatMap((record): SearchDefinition[] => {
        const tableId = lookupId(record.values.AD_Table_ID)!;
        const table = tableName.get(tableId);
        const column = columnName.get(lookupId(record.values.AD_Column_ID)!);
        if(!table || !column) return [];
        const has = (name: string) => soColumns.records.some((c) =>
            lookupId(c.values.AD_Table_ID) === tableId && c.values.ColumnName === name);
        // As `DefaultSQLSearchProvider`: with a PO window, a table split by IsSOTrx (C_Payment by
        // IsReceipt) is searched once per window for its side; otherwise only the PO window.
        const splitBy = has("IsSOTrx") ? "IsSOTrx" : table === "C_Payment" && has("IsReceipt") ? "IsReceipt" : undefined;
        const windowOf = (id: number | undefined, value?: boolean): SearchWindow[] => {
            const name = id ? windowName.get(id) : undefined;
            if(!id || name === undefined) return [];
            return [{ windowId: id, windowName: name, isSOTrx: windowSOTrx.get(id) ?? true, soTrx: splitBy && value !== undefined ? { column: splitBy, value } : undefined }];
        };
        const soWindow = lookupId(record.values.AD_Window_ID);
        const poWindow = lookupId(record.values.PO_Window_ID);
        const searchWindows = poWindow && windowName.has(poWindow)
            ? splitBy ? [...windowOf(soWindow, true), ...windowOf(poWindow, false)] : windowOf(poWindow)
            : windowOf(soWindow);
        if(searchWindows.length === 0) return [];
        return [{
            id: record.id,
            name: String(record.values.Name ?? ""),
            transactionCode: optionalString(record.values.TransactionCode),
            dataType: listCode(record.values.DataType) ?? "S",
            tableId,
            tableName: table,
            columnName: column,
            windows: searchWindows,
        }];
    });
    return { guide, searchable };
}

// The definitions a search uses: "/CODE text" those with that code, plain text those without one.
export const definitionsFor = (definitions: SearchDefinition[], typed: string): { definitions: SearchDefinition[]; text: string } => {
    const match = /^\/(\S+)\s+(.*)$/.exec(typed);
    if(match) {
        const code = match[1].toUpperCase();
        return { definitions: definitions.filter((d) => d.transactionCode?.toUpperCase() === code), text: match[2].trim() };
    }
    return { definitions: definitions.filter((d) => !d.transactionCode), text: typed.trim() };
}

// The `$filter` for one definition and window; undefined when the text can't match (no digits for a number).
export const searchFilter = (definition: SearchDefinition, window: SearchWindow, text: string): string | undefined => {
    let term: string;
    if(definition.dataType === "I") {
        const digits = text.replace(/\D/g, "");
        if(!digits) return undefined;
        term = `${definition.columnName} eq ${Number(digits)}`;
    } else {
        // ZK: UPPER(column) LIKE UPPER(text%). `$filter` can't escape a quote, so one is sent as
        // LIKE's `_`, as the lookups and Find do.
        const start = text.replace(/%+$/, "").toLowerCase().replaceAll("'", "_");
        if(!start) return undefined;
        term = `startswith(tolower(${definition.columnName}),'${start}')`;
    }
    return window.soTrx ? `${term} and ${window.soTrx.column} eq ${window.soTrx.value}` : term;
}

export interface SearchHit {
    definitionId: number;
    windowId: number;
    windowName: string;
    isSOTrx: boolean;
    tableId: number;
    recordId: number;
    // The record's identifier, as ZK labels a result.
    label: string;
}

// The first `pageSize` records of one definition, per window it searches.
export const searchRecords = async (authToken: string, definition: SearchDefinition, text: string,
                                    pageSize: number): Promise<SearchHit[]> => {
    const display = await identifierColumns(authToken, definition.tableId, definition.tableName + "_ID");
    const source: LookupSource = { tableId: definition.tableId, tableName: definition.tableName,
        keyColumn: definition.tableName + "_ID", displayColumns: display, whereFilter: "", orderBy: [] };
    const perWindow = await Promise.all(definition.windows.map(async (window) => {
        const filter = searchFilter(definition, window, text);
        if(!filter) return [];
        const params = new URLSearchParams({
            "$select": display.map((column) => column.name).join(","),
            "$filter": filter,
            "$top": String(pageSize),
        });
        const { data } = await HttpClient.get(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${definition.tableName.toLowerCase()}?`
            + params.toString().replaceAll("+", "%20"), { headers: headers(authToken) });
        return toLookupChoices(source, data as never).map((choice) => ({
            definitionId: definition.id, windowId: window.windowId, windowName: window.windowName,
            isSOTrx: window.isSOTrx,
            tableId: definition.tableId, recordId: choice.id, label: choice.name,
        }));
    }));
    return perWindow.flat();
}

// ZK's MAX_RESULTS_PER_SEARCH_IN_DOCUMENT_CONTROLLER, 3 when it isn't set or can't be read.
export const getSearchPageSize = async (authToken: string): Promise<number> => {
    try {
        const value = Number(await getSysConfigValue(authToken, "MAX_RESULTS_PER_SEARCH_IN_DOCUMENT_CONTROLLER"));
        return Number.isInteger(value) && value > 0 ? value : 3;
    } catch {
        return 3;
    }
}

import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {queryModel} from "./models";
import type {RawModelPage} from "./models";
import {toModelPage} from "./models";
import {whereClauseFilter} from "./whereClause";
import {DISPLAY_TYPE, type FieldDefinition, type RecordValue} from "./types";

// Where a table, table direct or search field's choices come from, as `MLookupFactory` works it
// out: the table, its key and the columns that make up a record's name (its identifier columns,
// or the reference's display column). There is no lookup endpoint, so the choices are read with
// `GET /models/{table}`.
export interface LookupSource {
    tableId: number;
    tableName: string;
    keyColumn: string;
    // The columns shown, joined with "_" as iDempiere's identifiers are; text ones are searched.
    displayColumns: { name: string; text: boolean }[];
    // AD_Ref_Table.WhereClause as a `$filter`, "" without one. Undefined for one `/models` can't
    // apply: the field then isn't editable here.
    whereFilter?: string;
    orderBy: string[];
    // AD_Ref_Table.AD_Window_ID: the window a zoom opens, in place of the table's own.
    zoomWindowId?: number;
    // AD_Ref_Table.AD_InfoWindow_ID: the info window a search field opens, in place of the table's.
    infoWindowId?: number;
}

// The text display types a lookup's text box searches with `tolower`.
const TEXT_TYPES: Set<number> = new Set([DISPLAY_TYPE.string, DISPLAY_TYPE.text]);

const ids = (value: RecordValue): number | undefined =>
    typeof value === "number" ? value : typeof value === "object" && value !== null ? Number(value.id) : undefined;

const first = async (authToken: string, table: string, filter: string, select: string[]) =>
    (await queryModel(authToken, table, { filter: [filter], select, top: 1 })).records[0];

// A table's identifier columns in order; the key when it has none.
export const identifierColumns = async (authToken: string, tableId: number, keyColumn: string): Promise<LookupSource["displayColumns"]> => {
    const { records } = await queryModel(authToken, "ad_column", {
        filter: [`AD_Table_ID eq ${tableId} and IsIdentifier eq true and IsActive eq true`],
        select: ["ColumnName", "AD_Reference_ID"],
        orderBy: ["SeqNo"],
    });
    const columns = records.map((column) => ({
        name: String(column.values.ColumnName),
        text: TEXT_TYPES.has(ids(column.values.AD_Reference_ID) ?? 0),
    }));
    return columns.length > 0 ? columns : [{ name: keyColumn, text: false }];
}

const yesNoColumnsOf = async (authToken: string, tableId: number): Promise<string[]> =>
    (await queryModel(authToken, "ad_column", { select: ["ColumnName"],
        filter: [`AD_Table_ID eq ${tableId} and AD_Reference_ID eq ${DISPLAY_TYPE.yesNo} and IsActive eq true`] }))
        .records.map((column) => String(column.values.ColumnName));

export const getLookupSource = async (authToken: string, field: FieldDefinition): Promise<LookupSource | undefined> => {
    const viaReference = field.referenceValueId !== undefined
        && (field.displayType === DISPLAY_TYPE.table || field.displayType === DISPLAY_TYPE.search);
    if(viaReference) {
        const refTable = await first(authToken, "ad_ref_table", `AD_Reference_ID eq ${field.referenceValueId}`,
            ["AD_Table_ID", "AD_Key", "AD_Display", "WhereClause", "OrderByClause", "IsValueDisplayed", "AD_Window_ID",
                "AD_InfoWindow_ID"]);
        if(!refTable) return undefined;
        const tableId = ids(refTable.values.AD_Table_ID);
        const table = await first(authToken, "ad_table", `AD_Table_ID eq ${tableId}`, ["TableName"]);
        const key = await first(authToken, "ad_column", `AD_Column_ID eq ${ids(refTable.values.AD_Key)}`, ["ColumnName"]);
        const display = await first(authToken, "ad_column", `AD_Column_ID eq ${ids(refTable.values.AD_Display)}`,
            ["ColumnName", "AD_Reference_ID"]);
        // A choice is kept by its number: a table kept by UUID can't be chosen from here.
        if(!table || !key || !display || String(key.values.ColumnName).endsWith("_UU")) return undefined;
        const whereClause = String(refTable.values.WhereClause ?? "");
        const yesNoColumns = /'[YN]'/.test(whereClause) ? await yesNoColumnsOf(authToken, table.id) : [];
        // A reference that displays its own key (AD_Org (Trx)) shows the record's identifier, as
        // `MLookupFactory` embeds it: `/models` never returns the key as a value.
        const displayColumns = display.id === key.id
            ? await identifierColumns(authToken, table.id, String(key.values.ColumnName))
            : [{ name: String(display.values.ColumnName), text: TEXT_TYPES.has(ids(display.values.AD_Reference_ID) ?? 0) }];
        return {
            tableId: table.id,
            tableName: String(table.values.TableName),
            keyColumn: String(key.values.ColumnName),
            displayColumns: refTable.values.IsValueDisplayed === true
                ? [{ name: "Value", text: true }, ...displayColumns] : displayColumns,
            whereFilter: whereClauseFilter(whereClause, String(table.values.TableName), yesNoColumns),
            orderBy: refTable.values.OrderByClause ? [] : [displayColumns[0].name],
            zoomWindowId: ids(refTable.values.AD_Window_ID) || undefined,
            infoWindowId: ids(refTable.values.AD_InfoWindow_ID) || undefined,
        };
    }
    // A locator is always an M_Locator, whatever its column is called (M_LocatorTo_ID).
    const keyColumn = field.displayType === DISPLAY_TYPE.locator ? "M_Locator_ID" : field.columnName;
    if(field.displayType !== DISPLAY_TYPE.tableDir && field.displayType !== DISPLAY_TYPE.search
        && field.displayType !== DISPLAY_TYPE.locator) return undefined;
    // Table direct: the column is named after the table's key.
    const tableName = keyColumn.replace(/_ID$/, "");
    const table = await first(authToken, "ad_table", `TableName eq '${tableName}'`, ["TableName"]);
    if(!table) return undefined;
    const displayColumns = await identifierColumns(authToken, table.id, keyColumn);
    return {
        tableId: table.id,
        tableName: String(table.values.TableName),
        keyColumn: keyColumn,
        displayColumns,
        whereFilter: "",
        orderBy: [displayColumns[0].name],
    };
}

// A record that can be chosen: its key and its name.
export interface LookupChoice {
    id: number;
    name: string;
}

export interface LookupQuery {
    // Matched from the start of any text display column, ignoring case.
    text?: string;
    // Only this record: to check that one chosen elsewhere passes the validation rule.
    id?: number;
    // AD_Val_Rule_ID: the field's dynamic validation, applied by the server with the context.
    validationRuleId?: number;
    // The record's values the rule refers to.
    context?: Record<string, string>;
    // A further `$filter` the choices have to pass.
    narrow?: string;
    top: number;
}

export const LOOKUP_CONTEXT_VALUE = /^[A-Za-z0-9\s-]+$/;

export const lookupFilter = (source: LookupSource, text?: string, id?: number, narrow?: string): string => {
    const terms = ["IsActive eq true"];
    if(narrow) terms.push(`(${narrow})`);
    if(source.whereFilter) terms.push(`(${source.whereFilter})`);
    if(id !== undefined) terms.unshift(`${source.keyColumn} eq ${id}`);
    const typed = text?.trim().toLowerCase().replaceAll("'", "_");
    const searched = source.displayColumns.filter((column) => column.text);
    if(typed && searched.length > 0) {
        terms.unshift("(" + searched.map((column) => `startswith(tolower(${column.name}),'${typed}')`).join(" or ") + ")");
    }
    return terms.join(" and ");
}

// A page of a lookup's table, under the field's validation rule.
export const queryLookupTable = async (authToken: string, source: LookupSource, query: {
    select: string[]; filter: string; orderBy: string[]; top: number; skip?: number;
    validationRuleId?: number; context?: Record<string, string>;
}): Promise<RawModelPage> => {
    const params = new URLSearchParams({ "$select": query.select.join(","), "$filter": query.filter, "$top": String(query.top) });
    if(query.skip) params.set("$skip", String(query.skip));
    if(query.orderBy.length) params.set("$orderby", query.orderBy.join(","));
    if(query.validationRuleId) {
        params.set("$valrule", String(query.validationRuleId));
        // The server only takes values of letters, digits, spaces and dashes.
        const context = Object.entries(query.context ?? {}).filter(([, value]) => LOOKUP_CONTEXT_VALUE.test(value));
        if(context.length) params.set("$context", context.map(([name, value]) => `${name}:${value}`).join(","));
    }
    const url = `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${source.tableName.toLowerCase()}?`
        + params.toString().replaceAll("+", "%20");
    const { data } = await HttpClient.get<RawModelPage>(url, {
        headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
    });
    return data;
}

export const searchLookup = async (authToken: string, source: LookupSource, query: LookupQuery): Promise<LookupChoice[]> =>
    toLookupChoices(source, await queryLookupTable(authToken, source, {
        select: source.displayColumns.map((column) => column.name),
        filter: lookupFilter(source, query.text, query.id, query.narrow),
        orderBy: source.orderBy, top: query.top, validationRuleId: query.validationRuleId, context: query.context,
    }));

// One record's choice, by its key: the name a value given only by its id shows.
export const getLookupChoice = async (authToken: string, source: LookupSource, id: number): Promise<LookupChoice | undefined> =>
    toLookupChoices(source, await queryLookupTable(authToken, source, {
        select: source.displayColumns.map((column) => column.name), filter: `${source.keyColumn} eq ${id}`, orderBy: [], top: 1,
    }))[0];

export const toLookupChoices = (source: LookupSource, raw: RawModelPage): LookupChoice[] =>
    toModelPage(raw).records.map((record) => ({
        id: record.id,
        name: source.displayColumns
            .map((column) => {
                const value = record.values[column.name];
                return typeof value === "object" && value !== null ? value.identifier : value ?? "";
            })
            .filter((part) => part !== "")
            .join("_"),
    }));

// The context variables an AD_Val_Rule's code refers to: @C_BPartner_ID@, @#AD_Org_ID@, @Name:default@.
export const ruleVariables = (code: string): string[] =>
    [...new Set([...code.matchAll(/@([^@:]+)(?::[^@]*)?@/g)].map((match) => match[1]))];

export const getValidationRuleCode = async (authToken: string, ruleId: number): Promise<string> => {
    const rule = await first(authToken, "ad_val_rule", `AD_Val_Rule_ID eq ${ruleId}`, ["Code"]);
    return String(rule?.values.Code ?? "");
}

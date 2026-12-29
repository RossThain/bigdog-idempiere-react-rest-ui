import type {InfoPage, InfoQuery} from "./info";
import {INFO_PAGE_SIZE, toInfoColumn} from "./info";
import {lookupFilter, type LookupSource, queryLookupTable} from "./lookups";
import {queryAllModels, queryModel, toModelPage} from "./models";
import {lookupId, type RawObject} from "./raw";
import {DISPLAY_TYPE, type InfoDefinition, type ModelRecord} from "./types";

// ZK's general search (`InfoGeneralPanel`): what a search field opens for a table with no info window.
// Its criteria and columns are worked out from the table's dictionary, and its records are read with
// `GET /models/{table}`, under the field's own where clause and validation rule.

export interface GeneralSearch {
    source: LookupSource;
    // AD_Val_Rule_ID, and the record's values the rule refers to.
    validationRuleId?: number;
    context?: Record<string, string>;
}

const MAX_CRITERIA = 4;

const TEXT_TYPES: Set<number> = new Set([DISPLAY_TYPE.string, DISPLAY_TYPE.text]);

// The types ZK's results show.
const SHOWN_TYPES: Set<number> = new Set([DISPLAY_TYPE.string, DISPLAY_TYPE.text, DISPLAY_TYPE.memo, DISPLAY_TYPE.yesNo,
    DISPLAY_TYPE.amount, DISPLAY_TYPE.number, DISPLAY_TYPE.quantity, DISPLAY_TYPE.integer, DISPLAY_TYPE.date,
    DISPLAY_TYPE.dateTime, DISPLAY_TYPE.time, DISPLAY_TYPE.timestampWithTimeZone, DISPLAY_TYPE.list,
    DISPLAY_TYPE.radioGroupList, DISPLAY_TYPE.payment, DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.search]);

const COLUMNS = ["ColumnName", "Name", "Description", "AD_Reference_ID", "AD_Reference_Value_ID", "IsKey", "IsParent",
    "IsIdentifier", "IsSelectionColumn", "SeqNo", "SeqNoSelection", "ColumnSQL"];

type Rank = (column: ModelRecord) => number[];

const yes = (value: unknown) => value === true ? 0 : 1;
const order = (value: unknown) => typeof value === "number" ? value : Number.MAX_SAFE_INTEGER;
const typeOf = ({ values }: ModelRecord) => lookupId(values.AD_Reference_ID) ?? 0;
const nameOf = ({ values }: ModelRecord) => String(values.ColumnName);
const isVirtual = ({ values }: ModelRecord) => typeof values.ColumnSQL === "string" && values.ColumnSQL !== "";

const sorted = (columns: ModelRecord[], rank: Rank) => [...columns].sort((a, b) => {
    const [ ra, rb ] = [ rank(a), rank(b) ];
    const at = ra.findIndex((value, index) => value !== rb[index]);
    return at < 0 ? a.id - b.id : ra[at] - rb[at];
});

// Up to four text columns to search by. `inWindow`: the columns some window shows, or undefined for a
// table with no window. ZK searches a virtual column too, which `/models` can't.
export const generalCriteria = (columns: ModelRecord[], inWindow: Set<number> | undefined): ModelRecord[] =>
    sorted(columns.filter((column) => TEXT_TYPES.has(typeOf(column)) && !isVirtual(column) && (inWindow?.has(column.id) ?? true)),
        (column) => [yes(column.values.IsIdentifier), yes(column.values.IsSelectionColumn), typeOf(column),
            order(column.values.SeqNoSelection), order(column.values.SeqNo)]).slice(0, MAX_CRITERIA);

// The columns the results show: what names, groups or finds a record, of those its tab shows.
export const generalColumns = (columns: ModelRecord[], inTab: Set<number> | undefined): ModelRecord[] =>
    sorted(columns.filter((column) => {
        const { values } = column;
        if(values.IsKey === true || !SHOWN_TYPES.has(typeOf(column)) || !(inTab?.has(column.id) ?? true)) return false;
        // Worked out in the window itself ("@SQL="): there is nothing to read.
        if(isVirtual(column) && String(values.ColumnSQL).startsWith("@")) return false;
        return values.IsIdentifier === true || values.IsParent === true || values.IsSelectionColumn === true
            || /^(value|description|documentno|.*name)$/i.test(nameOf(column));
    }), (column) => [yes(column.values.IsSelectionColumn), order(column.values.SeqNoSelection),
        yes(column.values.IsIdentifier), order(column.values.SeqNo), typeOf(column)]);

const isShown = ({ values }: ModelRecord) => values.IsDisplayed === true && values.IsEncrypted !== true && !values.ObscureType;

const fieldColumns = async (authToken: string, filter: string): Promise<Set<number>> => {
    const fields = await queryAllModels(authToken, "ad_field", { select: ["AD_Column_ID", "IsDisplayed", "IsEncrypted", "ObscureType"],
        filter: [filter, "IsActive eq true"], orderBy: ["AD_Field_ID"] });
    return new Set(fields.filter(isShown).flatMap((field) => lookupId(field.values.AD_Column_ID) ?? []));
}

export const getGeneralInfoDefinition = async (authToken: string, search: GeneralSearch): Promise<InfoDefinition> => {
    const { tableId, keyColumn } = search.source;
    const ofTable = `AD_Table_ID eq ${tableId}`;
    const [ table, tabs, columns ] = await Promise.all([
        queryModel(authToken, "ad_table", { select: ["Name", "AD_Window_ID"], filter: [ofTable], top: 1 }),
        queryAllModels(authToken, "ad_tab", { select: ["AD_Window_ID", "IsSortTab"], filter: [ofTable, "IsActive eq true"], orderBy: ["AD_Tab_ID"] }),
        queryAllModels(authToken, "ad_column", { select: COLUMNS, filter: [ofTable, "IsActive eq true"], orderBy: ["AD_Column_ID"] }),
    ]);
    const windowId = lookupId(table.records[0]?.values.AD_Window_ID);
    const usable = tabs.filter((tab) => tab.values.IsSortTab !== true);
    // The table's own window's first tab of it, else the first of any window.
    const tab = usable.find((candidate) => lookupId(candidate.values.AD_Window_ID) === windowId) ?? usable[0];
    const texts = columns.filter((column) => TEXT_TYPES.has(typeOf(column)));
    const [ inWindow, inTab ] = await Promise.all([
        tabs.length > 0 && texts.length > 0
            ? fieldColumns(authToken, `AD_Column_ID in (${texts.map((column) => column.id).join(",")})`) : undefined,
        tab && fieldColumns(authToken, `AD_Tab_ID eq ${tab.id}`),
    ]);
    const criteria = generalCriteria(columns, inWindow);
    // ZK's message for it (NoQueryColumnsFound).
    if(criteria.length === 0) throw new Error("No Query Columns found");
    const shown = generalColumns(columns, inTab);
    const first = shown.find((column) => !isVirtual(column));
    const toColumn = (column: ModelRecord, index: number) => toInfoColumn({ ...column.values, id: column.id, SeqNo: index, SeqNoSelection: 0,
        IsDisplayed: true, IsQueryCriteria: true, QueryOperator: "Like",
        // Typed text is tried in every criterion, as ZK's, not only in those that name the record.
        IsIdentifier: true } as RawObject);
    const key = columns.find((column) => nameOf(column) === keyColumn);
    return {
        id: 0, slug: "", tableId,
        name: `Info ${String(key?.values.Name ?? table.records[0]?.values.Name ?? "")}`,
        // Each a one-line box, a text column's too.
        criteria: criteria.map(toColumn).map((column) => ({ ...column, displayType: DISPLAY_TYPE.string })),
        columns: shown.map(toColumn),
        orderBy: first ? [nameOf(first)] : [],
        general: { ...search, unsortable: columns.filter(isVirtual).map(nameOf) },
    };
}

// The criteria as a `$filter`: each from the start of its column, ignoring case.
export const generalFilter = (criteria: InfoQuery["criteria"]): string =>
    Object.entries(criteria).filter(([, value]) => String(value).trim() !== "").map(([column, value]) =>
        `startswith(tolower(${column}),'${String(value).trim().toLowerCase().replaceAll("'", "_")}')`).join(" and ");

export const getGeneralInfoRecords = async (authToken: string, definition: InfoDefinition, search: InfoQuery, pageNo: number): Promise<InfoPage> => {
    const { source, validationRuleId, context, unsortable } = definition.general!;
    const wanted = search.orderBy?.length ? search.orderBy
        : search.sortColumn ? [search.sortColumn + (search.descending ? " desc" : "")] : definition.orderBy;
    // The key last, so that pages don't overlap where rows tie.
    const orderBy = [...wanted.filter((term) => !unsortable.includes(term.split(" ")[0])), source.keyColumn];
    const page = toModelPage(await queryLookupTable(authToken, source, {
        select: definition.columns.map((column) => column.columnName),
        filter: lookupFilter(source, undefined, undefined, generalFilter(search.criteria)),
        orderBy, validationRuleId, context, top: INFO_PAGE_SIZE, skip: (pageNo - 1) * INFO_PAGE_SIZE,
    }));
    const before = (pageNo - 1) * INFO_PAGE_SIZE;
    return {
        // `/models` gives the key as the record's id, not as a value.
        records: page.records.map((record, index) => ({ id: before + index, values: { ...record.values, [source.keyColumn]: record.id } })),
        pageNo, total: page.rowCount, hasNextPage: before + page.records.length < page.rowCount,
    };
}

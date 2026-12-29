import runEnvRequest from "../../env/runEnvRequest";
import {getExportReferences, getRecordsById} from "../../rest/exportReferences";
import {DISPLAY_TYPE, type FieldDefinition, type ModelRecord, type RecordValue, type TabDefinition} from "../../rest/types";
import {getWindowDefinition} from "../../rest/window";
import {addModelValues, getTabRecords, type ParentRecord, type TabQuery} from "../../rest/windowRecords";
import {csvColumns, csvFields, csvRows, csvValue, locationFields, toCsv, type CsvColumn} from "./csvExport";
import {toXlsx, xlsxFields} from "../../windowKit/domain/xlsxExport";

// ZK's file types, labelled by their AD_Message. Its old .xls and its 2Pack aren't offered: Excel
// opens .xlsx, and the server builds a 2Pack.
export const EXPORT_TYPES = [
    { extension: "csv", label: "csv - Excel Comma Separated Values file" },
    { extension: "xlsx", label: "xlsx - Excel file" },
] as const;

export type ExportExtension = typeof EXPORT_TYPES[number]["extension"];

// The records to export: a tab's, as the window found and sorted them, or only its current one.
export interface ExportSource {
    windowSlug: string;
    tab: TabDefinition;
    parent?: ParentRecord;
    query: TabQuery;
    current: ModelRecord;
}

export interface ExportFile {
    name: string;
    content: Blob;
}

// The detail tabs a CSV can hold, of those shown under the exported tab (`isExportableTab`): not
// read-only, one per table, and only under a window's first level.
export const exportableTabs = (details: TabDefinition[]): TabDefinition[] => details.filter((tab, index) =>
    details.findIndex((other) => other.tableName === tab.tableName) === index && !tab.sortTab && !tab.readOnly && tab.tabLevel <= 1);

// AD_Window_ID of Location, whose fields are a location's columns.
const LOCATION_WINDOW = 121;

// How many records have their detail tabs read at a time.
const TOGETHER = 4;

// Every record of a tab, page after page. The windows endpoints leave out a field its record's logic
// hides, which ZK exports, so the fields' columns are read from the table as well.
const readRecords = async (windowSlug: string, tab: TabDefinition, parent: ParentRecord | undefined, query: TabQuery,
                           fields: FieldDefinition[]): Promise<ModelRecord[]> => {
    const records: ModelRecord[] = [];
    for(let pageNo = 0, pageCount = 1; pageNo < pageCount; pageNo++) {
        const page = await runEnvRequest((authToken) => getTabRecords(authToken, windowSlug, tab.slug, tab.keyColumnName, parent, { ...query, pageNo }));
        records.push(...await withColumns(tab, page.records, fields));
        pageCount = page.pageCount;
    }
    return records;
}

const withColumns = (tab: TabDefinition, records: ModelRecord[], fields: FieldDefinition[]) => {
    const columns = fields.filter((field) => !field.virtual && !field.key).map((field) => field.columnName);
    return runEnvRequest((authToken) => addModelValues(authToken, tab, records, columns));
}

const exportedRecords = (source: ExportSource, currentOnly: boolean, fields: FieldDefinition[]) => currentOnly
    ? withColumns(source.tab, [source.current], fields)
    : readRecords(source.windowSlug, source.tab, source.parent, source.query, fields);

const idOf = (value: RecordValue | undefined): number | undefined => {
    const id = typeof value === "object" && value !== null ? value.id : value;
    return typeof id === "number" ? id : undefined;
}

const exportCsv = async (source: ExportSource, currentOnly: boolean, details: TabDefinition[], locale?: string): Promise<string> => {
    if(source.tab.readOnly) throw new Error(`${source.tab.name} is readonly`);
    const tabs = [source.tab, ...details];
    const tabFields = tabs.map(csvFields);
    if(tabFields[0].length === 0) throw new Error(`${source.tab.name}: Did not find any available field to be exported.`);
    const located = tabFields.flat().some((field) => field.displayType === DISPLAY_TYPE.location);
    const location = located ? locationFields((await runEnvRequest((authToken) => getWindowDefinition(authToken, LOCATION_WINDOW))).tabs[0]) : [];
    const references = await runEnvRequest((authToken) => getExportReferences(authToken, [...tabFields.flat(), ...location]));
    const columns = tabs.map((tab, index) => csvColumns(tab, index > 0, references, location));

    // Each record with its lines in every detail tab.
    const records = await exportedRecords(source, currentOnly, tabFields[0]);
    const lines: ModelRecord[][][] = [];
    for(let start = 0; details.length > 0 && start < records.length; start += TOGETHER) {
        lines.push(...await Promise.all(records.slice(start, start + TOGETHER).map((record) => Promise.all(details.map((tab, index) =>
            readRecords(source.windowSlug, tab, { tabSlug: source.tab.slug, recordId: record.id }, {}, tabFields[index + 1]))))));
    }

    // The locations and the records the lookups point to are read once all their ids are known.
    const all = tabs.map((_, index) => index === 0 ? records : lines.flatMap((line) => line[index - 1]));
    const each = (visit: (column: CsvColumn, record: ModelRecord) => void) =>
        columns.forEach((tabColumns, index) => all[index].forEach((record) => tabColumns.forEach((column) => visit(column, record))));
    const locationIds = new Set<number>();
    each((column, record) => {
        const id = column.locationColumn && idOf(record.values[column.locationColumn]);
        if(id) locationIds.add(id);
    });
    const locations = await runEnvRequest((authToken) =>
        getRecordsById(authToken, "C_Location", location.map((field) => field.columnName), locationIds));
    const valueOf = (column: CsvColumn, record: ModelRecord): RecordValue | undefined => column.locationColumn
        ? locations.get(idOf(record.values[column.locationColumn]) ?? 0)?.[column.field.columnName]
        : record.values[column.field.columnName];
    const named = new Map<string, { tableName: string; column: string; ids: Set<number>; names: Map<number, Record<string, RecordValue>> }>();
    const nameKey = ({ tableName, column }: { tableName: string; column: string }) => `${tableName}.${column}`;
    each((column, record) => {
        const id = column.reference && idOf(valueOf(column, record));
        if(!column.reference || id === undefined) return;
        const key = nameKey(column.reference);
        if(!named.has(key)) named.set(key, { ...column.reference, ids: new Set(), names: new Map() });
        named.get(key)!.ids.add(id);
    });
    for(const entry of named.values()) {
        entry.names = await runEnvRequest((authToken) => getRecordsById(authToken, entry.tableName, [entry.column], entry.ids));
    }

    const text = (column: CsvColumn, record: ModelRecord): string => {
        const value = valueOf(column, record);
        const id = column.reference && idOf(value);
        if(!column.reference || id === undefined) return csvValue(column.field, value, locale);
        const names = named.get(nameKey(column.reference))?.names.get(id);
        // Better no file than one that loses the reference without a word.
        if(!names) throw new Error(`${column.header}: can't read ${column.reference.tableName} ${id}`);
        return csvValue(column.field, names[column.reference.column]);
    };
    const row = (index: number, record: ModelRecord) => columns[index].map((column) => text(column, record));
    return toCsv([
        columns.flat().map((column) => column.header),
        ...records.flatMap((record, index) => csvRows(row(0, record), details.map((_, detail) => ({
            width: columns[detail + 1].length,
            lines: lines[index][detail].map((line) => row(detail + 1, line)),
        })))),
    ]);
}

// The file ZK's Export would give (`ExportAction`), named as its exporters name it. `details`, the
// chosen detail tabs, go only in a CSV.
const exportTab = async (source: ExportSource, extension: ExportExtension, currentOnly: boolean, details: TabDefinition[],
                         locale?: string): Promise<ExportFile> => {
    if(extension === "csv") {
        return { name: `Export_${source.tab.tableName}.csv`,
            content: new Blob([await exportCsv(source, currentOnly, details, locale)], { type: "text/csv;charset=utf-8" }) };
    }
    const fields = xlsxFields(source.tab);
    return { name: `${source.tab.name}.xlsx`,
        content: new Blob([toXlsx(source.tab.name, fields, await exportedRecords(source, currentOnly, fields))],
            { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }) };
}

export default exportTab;

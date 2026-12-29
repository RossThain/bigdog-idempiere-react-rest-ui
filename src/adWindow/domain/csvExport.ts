// ZK's CSV export of a tab (`GridTabCSVExporter`), which its CSV import reads back: which fields it
// has, how its columns are named and how its values are written. Plain TypeScript.

import {DISPLAY_TYPE, type FieldDefinition, type RecordValue, type TabDefinition} from "../../rest/types";
import type {ExportReference} from "../../rest/exportReferences";
import {contextText, formatNumber, valueKind} from "../../windowKit/domain/fieldValue";

export interface CsvColumn {
    header: string;
    field: FieldDefinition;
    reference?: ExportReference;
    // A location's own column (Address1, City...): the tab's column holding the location.
    locationColumn?: string;
}

const NOT_EXPORTED: Set<number> = new Set([DISPLAY_TYPE.button, DISPLAY_TYPE.binary]);

// The tab's fields that can be filled by an import, in grid order: those the grid shows that aren't
// read-only, and the ones linking the record to its parent.
// Of a grid the user customized, only its own columns.
export const csvFields = (tab: TabDefinition): FieldDefinition[] => tab.fields
    .filter((field) => (tab.customized || field.columnName !== "AD_Client_ID") && !NOT_EXPORTED.has(field.displayType)
        && !field.virtual && !field.encrypted && (field.displayed || field.displayedGrid)
        && ((!field.readOnly && field.displayedGrid) || (!tab.customized && (field.parent
            || (tab.tabLevel > 0 && field.columnName === tab.linkColumnName)))))
    .sort((a, b) => a.seqNoGrid - b.seqNoGrid);

// What a location's columns are taken from: the Location window's fields.
export const locationFields = (tab: TabDefinition): FieldDefinition[] => tab.fields
    .filter((field) => field.displayed && !["AD_Client_ID", "AD_Org_ID", "IsActive"].includes(field.columnName));

const columnName = (field: FieldDefinition, reference?: ExportReference) =>
    field.columnName + (reference ? `[${reference.column}]` : "");

// A tab's columns; a detail tab's are named after its table ("C_OrderLine>QtyEntered"). A location is
// written as its own columns, after the others ("C_BPartner_Location>C_Location>City").
export const csvColumns = (tab: TabDefinition, detail: boolean, references: Map<number, ExportReference>,
                           location: FieldDefinition[]): CsvColumn[] => {
    const fields = csvFields(tab);
    const own = fields.filter((field) => field.displayType !== DISPLAY_TYPE.location).map((field): CsvColumn => {
        const reference = references.get(field.id);
        return { header: (detail ? `${tab.tableName}>` : "") + columnName(field, reference), field, reference };
    });
    const located = fields.filter((field) => field.displayType === DISPLAY_TYPE.location).at(-1);
    return !located ? own : [...own, ...location.map((field): CsvColumn => {
        const reference = references.get(field.id);
        return { header: `${tab.tableName}>C_Location>${columnName(field, reference)}`, field, reference, locationColumn: located.columnName };
    })];
}

const two = (value: number) => String(value).padStart(2, "0");

// "yyyy-MM-dd HH:mm:ss", in the browser's time zone.
const dateTimeText = (value: string): string => {
    const date = new Date(value);
    if(Number.isNaN(date.getTime())) return value;
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} `
        + `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
}

// A spreadsheet would run text starting like a formula, so it gets a space before it (`Util.sanitizeCsvValue`).
const sanitize = (text: string) => /^[=+\-@]/.test(text) ? " " + text : text;

// A value as the import reads it: a list's key (a payment rule's name), a yes/no as Y or N.
export const csvValue = (field: FieldDefinition, value: RecordValue | undefined, locale?: string): string => {
    if(value === null || value === undefined) return "";
    if(typeof value === "boolean") return value ? "Y" : "N";
    if(field.displayType === DISPLAY_TYPE.payment && typeof value === "object") return sanitize(value.identifier);
    switch(valueKind(field.displayType)) {
        case "number": return typeof value === "number" && field.displayType !== DISPLAY_TYPE.id
            ? formatNumber(value, field.displayType, locale, false) : contextText(value);
        case "date": return String(value).slice(0, 10);
        case "dateTime": return dateTimeText(String(value));
        case "time": return String(value).slice(0, 8);
        default: return sanitize(contextText(value));
    }
}

const quoted = (text: string) => /[",\r\n]/.test(text) || text !== text.trim() ? `"${text.replaceAll('"', '""')}"` : text;

export const toCsv = (rows: string[][]): string => rows.map((row) => row.map(quoted).join(",") + "\r\n").join("");

// A record's rows: its own values with the first line of each detail tab beside them, then the
// remaining lines, the record's columns left empty. `details` has each detail tab's lines.
export const csvRows = (own: string[], details: { width: number; lines: string[][] }[]): string[][] => {
    const count = Math.max(1, ...details.map((detail) => detail.lines.length));
    return Array.from({ length: count }, (_, index) => [
        ...(index === 0 ? own : own.map(() => "")),
        ...details.flatMap((detail) => detail.lines[index] ?? Array<string>(detail.width).fill("")),
    ]);
}

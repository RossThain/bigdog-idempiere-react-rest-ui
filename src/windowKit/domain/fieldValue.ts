// A field's value as text, for the grid and the read-only editors, formatted by its display type
// the way `DisplayType.getNumberFormat` and `getDateFormat` do for the login language. Plain
// TypeScript.

import {DISPLAY_TYPE, type FieldDefinition, type RecordValue} from "../../rest/types";
import type {ContextValue} from "../../env/context";

// A record's or a process's values, by column name.
export type RecordValues = Record<string, RecordValue>;

// What kind of value a display type holds, which decides how it is shown and filtered.
export type ValueKind = "text" | "number" | "date" | "dateTime" | "time" | "yesNo" | "lookup" | "button" | "binary";

const NUMBER_TYPES: Set<number> = new Set([DISPLAY_TYPE.integer, DISPLAY_TYPE.amount, DISPLAY_TYPE.number,
    DISPLAY_TYPE.quantity, DISPLAY_TYPE.costPrice, DISPLAY_TYPE.id]);

const LOOKUP_TYPES: Set<number> = new Set([DISPLAY_TYPE.list, DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir,
    DISPLAY_TYPE.search, DISPLAY_TYPE.location, DISPLAY_TYPE.locator, DISPLAY_TYPE.account,
    DISPLAY_TYPE.assignment, DISPLAY_TYPE.productAttribute, DISPLAY_TYPE.payment, DISPLAY_TYPE.radioGroupList,
    DISPLAY_TYPE.tableUU, DISPLAY_TYPE.tableDirUU, DISPLAY_TYPE.searchUU, DISPLAY_TYPE.chosenMultipleSelectionList,
    DISPLAY_TYPE.chosenMultipleSelectionTable, DISPLAY_TYPE.chosenMultipleSelectionSearch,
    DISPLAY_TYPE.schedulerState, DISPLAY_TYPE.recordId, DISPLAY_TYPE.printerName]);

const BINARY_TYPES: Set<number> = new Set([DISPLAY_TYPE.binary, DISPLAY_TYPE.image, DISPLAY_TYPE.chart,
    DISPLAY_TYPE.dashboardContent]);

// Whether a field has no value, so a mandatory one still needs filling (`WEditor.isNullOrEmpty`). A
// yes/no is never empty: one the server left out is No. A button holds no value to fill.
export const isEmptyValue = (field: Pick<FieldDefinition, "displayType">, value: RecordValue | undefined): boolean => {
    if(field.displayType === DISPLAY_TYPE.button || field.displayType === DISPLAY_TYPE.yesNo) return false;
    return value === null || value === undefined || value === "";
}

export const valueKind = (displayType: number): ValueKind => {
    if(NUMBER_TYPES.has(displayType)) return "number";
    if(LOOKUP_TYPES.has(displayType)) return "lookup";
    if(BINARY_TYPES.has(displayType)) return "binary";
    switch(displayType) {
        case DISPLAY_TYPE.date: return "date";
        case DISPLAY_TYPE.dateTime:
        case DISPLAY_TYPE.timestampWithTimeZone: return "dateTime";
        case DISPLAY_TYPE.time: return "time";
        case DISPLAY_TYPE.yesNo: return "yesNo";
        case DISPLAY_TYPE.button: return "button";
        default: return "text";
    }
}

// iDempiere's language code ("en_GB") as a locale ("en-GB"); the browser's when not given.
export const toLocale = (language: string | undefined): string | undefined =>
    language ? language.replace("_", "-") : undefined;

// `DisplayType.getNumberFormat`: whole numbers for an integer, at least two decimals for an
// amount or cost price, none needed for a quantity and at least one for any other number.
const numberOptions = (displayType: number): Intl.NumberFormatOptions => {
    switch(displayType) {
        case DISPLAY_TYPE.integer:
        case DISPLAY_TYPE.id: return { maximumFractionDigits: 0 };
        case DISPLAY_TYPE.quantity: return { minimumFractionDigits: 0, maximumFractionDigits: 12 };
        case DISPLAY_TYPE.amount:
        case DISPLAY_TYPE.costPrice: return { minimumFractionDigits: 2, maximumFractionDigits: 12 };
        default: return { minimumFractionDigits: 1, maximumFractionDigits: 12 };
    }
}

export const formatNumber = (value: number, displayType: number, locale?: string, grouped = true): string =>
    new Intl.NumberFormat(locale, { ...numberOptions(displayType), useGrouping: grouped }).format(value);

// A date ("2024-11-27") is a calendar day: shown as is, never moved by the time zone.
export const formatDate = (value: string, locale?: string): string => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if(!match) return value;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone: "UTC" }).format(date);
}

export const formatDateTime = (value: string, locale?: string): string => {
    const date = new Date(value);
    if(Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "medium" }).format(date);
}

// A lookup shows its identifier; a yes/no "Yes" or "No"; empty is "".
export const formatValue = (field: Pick<FieldDefinition, "displayType">, value: RecordValue | undefined,
                            locale?: string): string => {
    if(value === null || value === undefined) return "";
    if(typeof value === "object") return value.identifier;
    if(typeof value === "boolean") return value ? "Yes" : "No";
    switch(valueKind(field.displayType)) {
        case "number": return typeof value === "number" ? formatNumber(value, field.displayType, locale) : String(value);
        case "date": return formatDate(String(value), locale);
        case "dateTime": return formatDateTime(String(value), locale);
        default: return String(value);
    }
}

// A record's value as iDempiere writes it into the context: Y/N for a yes/no, the id of a lookup.
export const contextText = (value: RecordValue | ContextValue | undefined): string => {
    if(value === null || value === undefined) return "";
    if(typeof value === "boolean") return value ? "Y" : "N";
    if(typeof value === "object") return String(value.id);
    return String(value);
}

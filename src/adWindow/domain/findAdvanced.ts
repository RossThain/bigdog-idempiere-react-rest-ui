// The advanced find of ZK's Find window (FindWindow.initAdvanced and cmd_saveAdvanced): rows of
// field, operator and value joined by AND or OR, grouped by brackets, written in the windows
// endpoints' `$filter` syntax. Plain TypeScript.
//
// What the REST filter can't express is left out: ZK's AND NOT and OR NOT (its `not` only takes a
// function), the Tab column (a child tab's EXISTS), and a LIKE matching the whole text (`startswith`
// always adds the trailing %).

import type {FieldDefinition, Lookup} from "../../rest/types";
import {parseNumber} from "../../windowKit/domain/parseValue";
import {findKind, quote, nextDay, type FindKind} from "./findFilter";

export type FindOperator = "eq" | "neq" | "ilike" | "like" | "notLike" | "gt" | "ge" | "lt" | "le" | "between"
    | "null" | "notNull";

// The operators' names, as ZK's OPERATOR_ messages.
export const OPERATOR_NAMES: Record<FindOperator, string> = {
    eq: "=",
    neq: "Not Equal",
    ilike: "Like (Ignore Case)",
    like: "Like",
    notLike: "Not Like",
    gt: ">",
    ge: ">=",
    lt: "<",
    le: "<=",
    between: "Between",
    null: "Is Null",
    notNull: "Not Null",
};

// MQuery's lists: OPERATORS_STRINGS, OPERATORS_NUMBERS, OPERATORS_DATES and OPERATORS_LOOKUP.
const ORDERED: FindOperator[] = ["eq", "neq", "gt", "ge", "lt", "le", "between", "null", "notNull"];
const LOOKUP: FindOperator[] = ["eq", "neq", "null", "notNull"];

export const operatorsFor = (field: FieldDefinition): FindOperator[] => {
    switch(findKind(field)) {
        case "text": return ["eq", "neq", "ilike", "like", "notLike", "gt", "ge", "lt", "le", "between", "null", "notNull"];
        case "number":
        case "date": return ORDERED;
        default: return LOOKUP;
    }
}

export type AndOr = "and" | "or";

// One row of the advanced panel. `open` and `close` count its brackets, as ZK's "(", "((", "(((".
export interface AdvancedRow {
    key: number;
    andOr: AndOr;
    open: number;
    column: string;
    operator: FindOperator;
    value: string;
    choice?: Lookup;
    to: string;
    close: number;
}

let rows = 0;

export const newRow = (): AdvancedRow =>
    ({ key: ++rows, andOr: "and", open: 0, column: "", operator: "eq", value: "", to: "", close: 0 });

// The fields offered, sorted by name as ZK's.
export const advancedFields = (fields: FieldDefinition[]): FieldDefinition[] =>
    [...fields].sort((a, b) => a.name.localeCompare(b.name));

export type AdvancedFilter = { filter?: string; error?: string };

// The rows as one filter. A row with no field, or with no value its operator needs, is left out
// as ZK's; brackets that don't pair up are refused.
export const advancedFilter = (fields: FieldDefinition[], rows: AdvancedRow[], locale?: string): AdvancedFilter => {
    let depth = 0;
    let filter = "";
    for(const row of rows) {
        const field = fields.find((candidate) => candidate.columnName === row.column);
        const term = field && rowTerm(field, row, locale);
        if(!term) continue;
        depth += row.open - row.close;
        if(depth < 0) break;
        const grouped = "(".repeat(row.open) + term + ")".repeat(row.close);
        filter = filter ? `${filter} ${row.andOr} ${grouped}` : grouped;
    }
    if(depth !== 0) return { error: "The brackets don't pair up." };
    return { filter: filter || undefined };
}

const rowTerm = (field: FieldDefinition, row: AdvancedRow, locale?: string): string | undefined => {
    const column = field.columnName;
    const { operator } = row;
    if(operator === "null") return `${column} eq null`;
    if(operator === "notNull") return `${column} neq null`;
    const kind = findKind(field);
    if(!kind) return undefined;
    const from = literal(kind, row.value, row.choice, locale);
    if(from === undefined) return undefined;
    switch(operator) {
        case "ilike": return `startswith(tolower(${column}),${quote(row.value.trim().toLowerCase())})`;
        case "like": return `startswith(${column},${quote(row.value.trim())})`;
        case "notLike": return `not startswith(${column},${quote(row.value.trim())})`;
    }
    // A day stands for the whole day, so a date with a time also matches, as the simple find.
    if(kind === "date") return dateTerm(column, operator, row.value.trim(), row.to.trim());
    if(operator === "between") {
        const to = literal(kind, row.to, undefined, locale);
        return to === undefined ? undefined : `(${column} ge ${from} and ${column} le ${to})`;
    }
    return `${column} ${operator} ${from}`;
}

const dateTerm = (column: string, operator: FindOperator, day: string, to: string): string | undefined => {
    const start = quote(day);
    const after = quote(nextDay(day));
    switch(operator) {
        case "eq": return `(${column} ge ${start} and ${column} lt ${after})`;
        case "neq": return `(${column} lt ${start} or ${column} ge ${after})`;
        case "gt": return `${column} ge ${after}`;
        case "ge": return `${column} ge ${start}`;
        case "lt": return `${column} lt ${start}`;
        case "le": return `${column} lt ${after}`;
        case "between": return to ? `(${column} ge ${start} and ${column} lt ${quote(nextDay(to))})` : undefined;
        default: return undefined;
    }
}

// The value as a filter literal; undefined when nothing usable was given.
const literal = (kind: FindKind, value: string, choice: Lookup | undefined, locale?: string): string | undefined => {
    const text = value.trim();
    switch(kind) {
        case "lookup": {
            const id = choice?.id;
            if(id === undefined || id === "") return undefined;
            return typeof id === "number" ? String(id) : quote(id);
        }
        case "number": {
            const number = parseNumber(text, locale);
            return number === null ? undefined : String(number);
        }
        case "yesNo": return text ? String(text === "Y") : undefined;
        default: return text ? quote(text) : undefined;
    }
}

// The saved queries and History of ZK's Find window (FindWindow.parseUserQuery, appendCode,
// saveQuery and addHistoryRestriction). Plain TypeScript.
//
// A query's code is ZK's: conditions joined by `<~>`, each `column<^>operator<^>value<^>value2<^>
// andOr<^>(<^>)<^>tabUU`, with MQuery's operators (" LIKE ", "!=") and values as ZK writes them
// (a date as "2026-12-18 00:00:00.0", a lookup as its id). A History choice is added at the end as
// `<~><#>Month`. Queries saved here and in ZK are read by both.

import type {FieldDefinition} from "../../rest/types";
import {newRow, type AdvancedRow, type FindOperator} from "./findAdvanced";
import {findKind, type FindValues} from "./findFilter";

const SEGMENT = "<~>";
const FIELD = "<^>";
const HISTORY = "<#>";

// ZK's History choices: records created in the last year, month, week or day. Empty (none chosen)
// and All both find every record; only a chosen one is saved with a query, as ZK's.
export type HistoryRange = "" | "All" | "Year" | "Month" | "Week" | "Day";

export const HISTORY_RANGES: { value: HistoryRange; name: string }[] = [
    { value: "", name: "" },
    { value: "All", name: "All" },
    { value: "Year", name: "Year" },
    { value: "Month", name: "Month" },
    { value: "Week", name: "Week" },
    { value: "Day", name: "Day" },
];

// FindWindow.getHistoryDays.
const HISTORY_DAYS: Record<HistoryRange, number> = { "": 0, All: 0, Year: 365, Month: 31, Week: 7, Day: 1 };

const isHistoryRange = (value: string): value is HistoryRange => HISTORY_RANGES.some((range) => range.value === value);

// The filter with History's restriction added, as ZK's `Created >= getDate()-days`.
export const withHistory = (filter: string | undefined, range: HistoryRange, now = new Date()): string | undefined => {
    if(!HISTORY_DAYS[range]) return filter;
    const since = new Date(now.getTime() - HISTORY_DAYS[range] * 24 * 60 * 60 * 1000);
    const created = `Created ge '${since.toISOString()}'`;
    return filter ? `(${filter}) and ${created}` : created;
}

// MQuery's operators, as ZK writes them in a query's code.
const OPERATOR_CODES: Record<FindOperator, string> = {
    eq: "=",
    neq: "!=",
    ilike: " ILIKE ",
    like: " LIKE ",
    notLike: " NOT LIKE ",
    gt: ">",
    ge: ">=",
    lt: "<",
    le: "<=",
    between: " BETWEEN ",
    null: " IS NULL ",
    notNull: " IS NOT NULL ",
};

const operatorOf = (code: string): FindOperator | undefined =>
    (Object.keys(OPERATOR_CODES) as FindOperator[]).find((operator) => OPERATOR_CODES[operator] === code);

export type ParsedQuery = { rows: AdvancedRow[]; history: HistoryRange; error?: undefined } | { error: string };

// A saved query's code as Advanced rows, or why it can't be searched here. `tabUU` is the tab's
// AD_Tab_UU: a condition on another tab (ZK's Tab column) can't be.
export const parseQuery = (code: string, fields: FieldDefinition[], tabUU?: string): ParsedQuery => {
    if(code.startsWith("@SQL=")) return { error: "This query is SQL, which can't be run here." };
    const [ conditions, historyPart = "" ] = code.split(HISTORY);
    const history = historyPart.trim();
    const rows: AdvancedRow[] = [];
    for(const segment of conditions.split(SEGMENT)) {
        if(!segment.trim()) continue;
        const [ column = "", operatorCode = "", value = "", value2 = "", andOr = "", open = "", close = "", uu = "" ] = segment.split(FIELD);
        if(uu && uu !== tabUU) return { error: "This query searches another tab, which can't be done here." };
        const field = fields.find((candidate) => candidate.columnName === column);
        if(!field || !findKind(field)) return { error: `This query searches ${column}, which can't be searched here.` };
        const operator = operatorOf(operatorCode);
        if(!operator) return { error: `This query uses the operator "${operatorCode.trim()}", which can't be used here.` };
        const joint = andOr.trim().toUpperCase();
        if(joint.includes("NOT")) return { error: "This query uses AND NOT or OR NOT, which can't be used here." };
        rows.push({ ...newRow(), andOr: joint === "OR" ? "or" : "and", open: open.length, close: close.length,
            column, operator, ...fromCode(field, value, value2) });
    }
    return { rows, history: isHistoryRange(history) ? history : "" };
}

// A value as ZK wrote it, as a row holds it. A lookup's name isn't in the code: it shows its id
// until the name is read.
const fromCode = (field: FieldDefinition, value: string, value2: string): Pick<AdvancedRow, "value" | "to" | "choice"> => {
    switch(findKind(field)) {
        case "date": return { value: value.slice(0, 10), to: value2.slice(0, 10) };
        case "lookup": {
            if(!value) return { value: "", to: "" };
            const id = /^\d+$/.test(value) ? Number(value) : value;
            return { value, to: "", choice: { id, identifier: value } };
        }
        default: return { value, to: value2 };
    }
}

// A value as ZK writes it.
const toCode = (field: FieldDefinition, value: string, id?: number | string): string => {
    switch(findKind(field)) {
        case "date": return value ? `${value} 00:00:00.0` : "";
        case "lookup": return id === undefined ? "" : String(id);
        default: return value;
    }
}

const condition = (column: string, operator: FindOperator, value: string, value2: string, andOr: string,
                   open: string, close: string, tabUU: string) =>
    [column, OPERATOR_CODES[operator], value, value2, andOr, open, close, tabUU].join(FIELD);

const withHistoryCode = (conditions: string[], history: HistoryRange) =>
    [...conditions, ...(history ? [HISTORY + history] : [])].join(SEGMENT);

// The Advanced rows as a query's code. Rows with no field, or no value their operator needs, are
// left out, as ZK's.
export const advancedCode = (fields: FieldDefinition[], rows: AdvancedRow[], history: HistoryRange, tabUU = ""): string => {
    const conditions = rows.flatMap((row) => {
        const field = fields.find((candidate) => candidate.columnName === row.column);
        if(!field) return [];
        const needsValue = row.operator !== "null" && row.operator !== "notNull";
        const typed = needsValue ? toCode(field, row.value.trim(), row.choice?.id) : "";
        if(needsValue && !typed) return [];
        // Here a LIKE always matches the start (`startswith`); the % says so to ZK, which adds none.
        const isLike = row.operator === "ilike" || row.operator === "like" || row.operator === "notLike";
        const value = isLike && !typed.endsWith("%") ? typed + "%" : typed;
        const to = row.operator === "between" ? toCode(field, row.to.trim()) : "";
        return [condition(row.column, row.operator, value, to, row.andOr.toUpperCase(),
            "(".repeat(row.open), ")".repeat(row.close), tabUU)];
    });
    return withHistoryCode(conditions, history);
}

// The Lookup Record fields as a query's code, as ZK's cmd_saveSimple writes them: text as
// ILIKE, upper case with % at the end; a range as BETWEEN, or <= with only its end; anything else
// equal.
export const lookupCode = (fields: FieldDefinition[], values: FindValues, history: HistoryRange, tabUU = ""): string => {
    const conditions = fields.flatMap((field) => {
        const found = values[field.columnName];
        if(!found) return [];
        const from = toCode(field, found.from.trim(), found.choice?.id);
        const to = toCode(field, found.to?.trim() ?? "");
        const column = field.columnName;
        if(from && to) return [condition(column, "between", from, to, "AND", "", "", tabUU)];
        if(to) return [condition(column, "le", to, "", "AND", "", "", tabUU)];
        if(!from) return [];
        if(findKind(field) === "text") {
            const text = from.toUpperCase();
            return [condition(column, "ilike", text.endsWith("%") ? text : text + "%", "", "AND", "", "", tabUU)];
        }
        return [condition(column, "eq", from, "", "AND", "", "", tabUU)];
    });
    return withHistoryCode(conditions, history);
}

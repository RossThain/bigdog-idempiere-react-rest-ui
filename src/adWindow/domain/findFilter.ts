// The simple find of ZK's Find window (FindWindow.initSimple and cmd_saveSimple), written in the
// windows endpoints' `$filter` syntax. Plain TypeScript.

import {DISPLAY_TYPE, type FieldDefinition, type Lookup, type TabDefinition} from "../../rest/types";
import {valueKind} from "../../windowKit/domain/fieldValue";
import {parseNumber} from "../../windowKit/domain/parseValue";

// How a find field is filled in: text (starts with, ignoring case), a number or date range,
// yes or no, one of a list's values, or a record chosen as in the form.
export type FindKind = "text" | "number" | "date" | "yesNo" | "list" | "lookup";

// The lookups the form has an editor for: table and table direct dropdowns, and search boxes.
const LOOKUP_KINDS: Set<number> = new Set([DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.search]);

export const findKind = (field: FieldDefinition): FindKind | undefined => {
    if(field.displayType === DISPLAY_TYPE.list) return "list";
    if(LOOKUP_KINDS.has(field.displayType)) return "lookup";
    switch(valueKind(field.displayType)) {
        case "text": return "text";
        case "number": return "number";
        case "date":
        case "dateTime": return "date";
        case "yesNo": return "yesNo";
        // Other lookups (location, account, attributes...) have no editor to choose with yet.
        default: return undefined;
    }
}

const WELL_KNOWN = new Set(["Value", "Name", "DocumentNo", "Description"]);

export interface FindFields {
    // The columns marked for selection, in SeqNoSelection order.
    fields: FieldDefinition[];
    // The tab's other shown fields, behind ZK's "..." group.
    more: FieldDefinition[];
}

// As ZK: the selection columns first; when a tab has none, its Value, Name, DocumentNo and
// Description, else its first two fields. Columns the server can't filter (virtual or encrypted)
// are left out.
export const findFields = (tab: TabDefinition): FindFields => {
    const searchable = tab.fields.filter((field) => findKind(field) !== undefined && !field.virtual
        && !field.encrypted && field.columnName !== "AD_Client_ID");
    let fields = searchable.filter((field) => field.selectionColumn);
    let more = searchable.filter((field) => !field.selectionColumn && field.displayed);
    if(fields.length === 0) {
        fields = more.filter((field) => WELL_KNOWN.has(field.columnName));
        if(fields.length === 0) fields = more.filter((field) => field.columnName !== "AD_Org_ID").slice(0, 2);
        more = more.filter((field) => !fields.includes(field));
    }
    const order = (field: FieldDefinition) => field.seqNoSelection || Number.MAX_SAFE_INTEGER;
    return { fields: [...fields].sort((a, b) => order(a) - order(b)), more };
}

// What is typed or chosen in one find field: `to` is the end of a number or date range.
export interface FindValue {
    from: string;
    to?: string;
    // The record chosen in a lookup field.
    choice?: Lookup;
}

export type FindValues = Record<string, FindValue>;

// Every field filled in must match. Undefined when none is. Numbers are typed in the login
// language's format; one that isn't a number is left out.
export const findFilter = (fields: FieldDefinition[], values: FindValues, locale?: string): string | undefined => {
    const terms = fields.flatMap((field) => {
        const value = values[field.columnName];
        return value ? fieldTerms(field, value, locale) : [];
    });
    return terms.length > 0 ? terms.join(" and ") : undefined;
}

const fieldTerms = (field: FieldDefinition, { from, to, choice }: FindValue, locale?: string): string[] => {
    const column = field.columnName;
    const start = from.trim();
    const end = to?.trim() ?? "";
    switch(findKind(field)) {
        // ZK: UPPER(column) LIKE UPPER(value) with % added at the end, so it starts with the
        // value and a % typed in it is a wildcard.
        case "text": return start ? [`startswith(tolower(${column}),${quote(start.toLowerCase())})`] : [];
        case "yesNo": return start ? [`${column} eq ${start === "Y"}`] : [];
        case "list": return start ? [`${column} eq ${quote(start)}`] : [];
        // As ZK's: the chosen record's key, equal.
        case "lookup": {
            const id = choice?.id;
            if(id === undefined || id === "") return [];
            return [`${column} eq ${typeof id === "number" ? id : quote(id)}`];
        }
        case "number": {
            const low = parseNumber(start, locale) ?? undefined;
            const high = parseNumber(end, locale) ?? undefined;
            if(end === "") return low !== undefined ? [`${column} eq ${low}`] : [];
            return [
                ...(low !== undefined ? [`${column} ge ${low}`] : []),
                ...(high !== undefined ? [`${column} le ${high}`] : []),
            ];
        }
        // A day matches the whole day, so a date with a time also matches.
        case "date": {
            const last = end || start;
            return [
                ...(start ? [`${column} ge ${quote(start)}`] : []),
                ...(last ? [`${column} lt ${quote(nextDay(last))}`] : []),
            ];
        }
        default: return [];
    }
}

export const nextDay = (day: string) => {
    const date = new Date(day + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
}

// A text literal. The server's filter parser has no escape for a quote inside one (it strips the
// outer quotes only, and an odd number of quotes stops it splitting the filter at "and"), so a quote
// is sent as LIKE's one-character wildcard: "o'neill" finds O'Neill, and also anything with another
// character in that place.
export const quote = (value: string) => "'" + value.replaceAll("'", "_") + "'";

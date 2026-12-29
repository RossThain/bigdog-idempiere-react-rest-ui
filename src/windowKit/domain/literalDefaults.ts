// A new record's plain dictionary defaults, for the fields the server's defaults left out. The
// windows endpoints only return the fields that are shown in the server's context, so a field
// whose display logic reads context the server didn't have (Freight Cost Rule on a new order, for
// example) comes back without its default, though the server will still apply it on save. ZK
// shows it. Only literal defaults are used: `@...@` and `@SQL=` need the server. Plain TypeScript.

import {DISPLAY_TYPE, type FieldDefinition, type RecordValue} from "../../rest/types";
import {valueKind} from "./fieldValue";

const literal = (field: FieldDefinition): RecordValue | undefined => {
    const text = field.defaultValue.trim();
    if(text === "" || text.includes("@")) return undefined;
    const plain = text.replace(/^'(.*)'$/, "$1");
    if(field.displayType === DISPLAY_TYPE.list) return { id: plain, identifier: "" };
    switch(valueKind(field.displayType)) {
        case "yesNo": return plain === "Y";
        case "number": return Number.isNaN(Number(plain)) ? undefined : Number(plain);
        case "text": return plain;
        // Lookups, dates and the rest need the server to say what they mean.
        default: return undefined;
    }
}

export const withLiteralDefaults = (fields: FieldDefinition[], values: Record<string, RecordValue>): Record<string, RecordValue> => {
    const filled = { ...values };
    for(const field of fields) {
        if(field.columnName in filled || field.virtual) continue;
        const value = literal(field);
        if(value !== undefined) filled[field.columnName] = value;
    }
    return filled;
}

// The defaults that are only a column of a record above the new one (`@M_Warehouse_ID@` on an
// order's line), for the shown fields the server left out as its display logic couldn't be worked
// out there. `above` has the values of the records above. The server doesn't apply these on save, so
// they are sent.
export const inheritedDefaults = (fields: FieldDefinition[], values: Record<string, RecordValue>,
                                  above: Record<string, RecordValue>): Record<string, RecordValue> =>
    Object.fromEntries(fields.flatMap((field) => {
        const column = /^@(\w+)@$/.exec(field.defaultValue.trim())?.[1];
        const value = column === undefined ? undefined : above[column];
        return field.columnName in values || field.virtual || !field.displayed || field.displayLogic === ""
            || value === undefined || value === null ? [] : [[field.columnName, value]];
    }));

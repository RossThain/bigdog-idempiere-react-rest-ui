// An info window's criteria: what `@Variable@` in their logic reads, which are shown, and the
// values the server is sent. Plain TypeScript.

import type {Context} from "../../env/context";
import type {InfoColumn, RecordValue} from "../../rest/types";
import {contextText, type RecordValues} from "./fieldValue";
import {logicHolds} from "./fieldLogic";
import {withLiteralDefaults} from "./literalDefaults";
import type {VariableResolver} from "./logicEvaluator";

// `@Variable@` reads the criteria, then, for a search field's info window, the record the field
// is on (`opener`), then the login context.
export const criteriaResolver = (values: RecordValues, context: Context, opener?: VariableResolver): VariableResolver =>
    (variable) => {
        const colon = variable.indexOf(":");
        const name = colon >= 0 ? variable.slice(0, colon) : variable;
        const value = name in values ? contextText(values[name])
            : opener?.(name) || contextText(context[name]);
        return value === "" && colon >= 0 ? variable.slice(colon + 1) : value;
    };

// The criteria as the info window opens: their plain defaults, and those that are one variable, read
// from the opener's record or the login context (`@IsSOTrx:Y@`, Y when neither has it). A lookup's needs
// the server to name its record, and `@SQL=` to run it: both are left empty.
export const criteriaDefaults = (criteria: InfoColumn[], context: Context, opener?: VariableResolver): RecordValues => {
    const resolve = criteriaResolver({}, context, opener);
    return withLiteralDefaults(criteria.map((column) => {
        const variable = /^@([^@=]+)@$/.exec(column.defaultValue.trim())?.[1];
        return variable === undefined ? column : { ...column, defaultValue: resolve(variable) ?? "" };
    }), {});
}

// The criteria shown, as their display logic says. IsDisplayed is about the results, not these.
export const shownCriteria = (criteria: InfoColumn[], resolve: VariableResolver): InfoColumn[] =>
    criteria.filter((column) => logicHolds(column.displayLogic, resolve) ?? true);

const isEmpty = (value: RecordValue | undefined) => value === null || value === undefined || value === "";

// Mandatory criteria left empty, which stop a search as ZK's `InfoWindow.validateParameters` does.
// Pass the shown criteria: a hidden one isn't asked for.
export const missingCriteria = (criteria: InfoColumn[], values: RecordValues): InfoColumn[] =>
    criteria.filter((column) => column.mandatory && isEmpty(values[column.columnName]));

// The criteria sent to search: each shown one with a value, a lookup by its id, a yes/no as "Y" or
// "N": the server finds nothing by true or false. An empty one is left out, so it doesn't narrow the search.
export const searchParameters = (criteria: InfoColumn[], values: RecordValues): Record<string, string | number | boolean> => {
    const sent: Record<string, string | number | boolean> = {};
    for(const column of criteria) {
        const value = values[column.columnName];
        if(isEmpty(value)) continue;
        if(typeof value === "boolean") sent[column.columnName] = value ? "Y" : "N";
        else sent[column.columnName] = typeof value === "object" && value !== null ? value.id : value as string | number;
    }
    return sent;
}

// What a search field's typed text fills in when it opens the info window, as ZK's
// `InfoWindow.processQueryValue` does: the searches to try in order, the first that finds records
// winning, and what to leave filled in when none does.
// - Text with the identifier separator ("A001_Allans", iDempiere's default "_") is split over the
//   field's display columns, each part into the identifier criterion of that column
// - Else the text goes into each identifier criterion on its own, in the criteria's order
// - Found nothing: the text is left in the first criterion, as ZK does, and nothing is searched
// The info window's auto-complete column isn't read: `/infos` doesn't return it.
export const queryValueSearches = (criteria: InfoColumn[], text: string, displayColumns: string[],
                                   separator = "_"): { searches: RecordValues[]; fallback: RecordValues } => {
    const identifiers = criteria.filter((column) => column.identifier);
    const searches: RecordValues[] = [];
    const parts = text.split(separator);
    if(parts.length > 1) {
        const split: RecordValues = {};
        displayColumns.forEach((name, index) => {
            if(index < parts.length && identifiers.some((column) => column.columnName === name)) split[name] = parts[index];
        });
        if(Object.keys(split).length > 0) searches.push(split);
    }
    for(const column of identifiers) searches.push({ [column.columnName]: text });
    return { searches, fallback: criteria.length > 0 ? { [criteria[0].columnName]: text } : {} };
}

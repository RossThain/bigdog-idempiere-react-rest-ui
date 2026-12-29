// A process's parameter values: their defaults, what `@Variable@` reads in their logic, which
// must be filled, and the values the server is sent. The parts of `GridField.getDefault` and
// `ProcessParameterPanel` that need no server. Plain TypeScript.

import type {Context} from "../../env/context";
import {DISPLAY_TYPE, type ProcessDefinition, type ProcessParameter, type RecordValue} from "../../rest/types";
import type {ProcessRun} from "../../rest/process";
import type {ProcessPreference} from "../../rest/preferences";
import {contextText, valueKind, type RecordValues} from "../../windowKit/domain/fieldValue";
import {isDisplayed, isMandatory, logicHolds, type FieldState} from "../../windowKit/domain/fieldLogic";
import type {VariableResolver} from "../../windowKit/domain/logicEvaluator";
import {isMultiple} from "../../windowKit/domain/multipleValue";

// A range's upper value, in the values and the context: ZK names its second field this way.
export const toName = (columnName: string) => columnName + "_To";

// `@Variable@` reads the parameters, then the context the process was opened with (the login
// context, and a window's record when started from one). `@Name:value@` gives a value for when it
// is empty. `@#Date@`, which iDempiere sets at login, is `today` when the context has none.
export const parameterResolver = (values: RecordValues, context: Context, today: string): VariableResolver =>
    (variable) => {
        const colon = variable.indexOf(":");
        const name = colon >= 0 ? variable.slice(0, colon) : variable;
        let value = name in values ? contextText(values[name]) : contextText(context[name]);
        if(value === "" && name === "#Date") value = today;
        return value === "" && colon >= 0 ? variable.slice(colon + 1) : value;
    };

// The preference for a parameter that is nearest to where the process opened, as
// `GridField.defaultFromPreferenceForPanel` looks: this window and process, this window, this process, any.
const preferenceFor = (preferences: ProcessPreference[], attribute: string, windowId: number | undefined): string | undefined => {
    const own = preferences.filter((preference) => preference.attribute === attribute);
    // The last one read counts, as the server's later ones replace the earlier.
    const at = (window: boolean, process: boolean) => own.filter((preference) =>
        (window ? windowId !== undefined && preference.windowId === windowId : !preference.windowId) && (preference.processId !== undefined) === process).at(-1);
    return [at(true, true), at(true, false), at(false, true), at(false, false)].find((found) => found && found.value !== "")?.value;
}

// The values a process opens with, in order, so one may read an earlier one: the user's preference for
// a parameter, else its default. `@SQL=` defaults need the server and are left empty.
export const parameterDefaults = (parameters: ProcessParameter[], context: Context, today: string,
                                  preferences: ProcessPreference[] = [], windowId?: number): RecordValues => {
    const values: RecordValues = {};
    for(const parameter of parameters) {
        const resolve = parameterResolver(values, context, today);
        const preference = preferenceFor(preferences, parameter.columnName, windowId);
        const from = (preference === undefined ? null : toValue(parameter, preference)) ?? defaultValue(parameter, parameter.defaultValue, resolve);
        if(from !== null) values[parameter.columnName] = from;
        if(!parameter.range) continue;
        const to = defaultValue(parameter, parameter.defaultValueTo, resolve);
        if(to !== null) values[toName(parameter.columnName)] = to;
    }
    return values;
}

// The first of the `;`-separated defaults that gives a value; a part with an empty variable gives
// none, as `Env.parseContext` does.
const defaultValue = (parameter: ProcessParameter, text: string, resolve: VariableResolver): RecordValue => {
    if(text.trim().startsWith("@SQL=")) return null;
    for(const part of text.split(";")) {
        let empty = false;
        const parsed = part.trim().replace(/@([^@]+)@/g, (_, name: string) => {
            const value = resolve(name) ?? "";
            if(value === "") empty = true;
            return value;
        });
        if(empty || parsed === "") continue;
        const value = toValue(parameter, parsed.replace(/^'(.*)'$/, "$1"));
        if(value !== null) return value;
    }
    return null;
}

// Text from the dictionary or the context as a value: a lookup by its id, whose name is read
// later; a date as "2024-11-27"; a date and time as ISO.
const toValue = (parameter: ProcessParameter, text: string): RecordValue => {
    // A default of 0 or -1, which many have, is none of the choices.
    if(isMultiple(parameter)) return /^(0|-1)$/.test(text) ? null : { id: text, identifier: text };
    if(parameter.displayType === DISPLAY_TYPE.list) return { id: text, identifier: "" };
    switch(valueKind(parameter.displayType)) {
        case "yesNo": return text === "Y" || text === "true";
        case "number": return Number.isNaN(Number(text)) ? null : Number(text);
        case "lookup": return /^\d+$/.test(text) ? { id: Number(text), identifier: "" } : null;
        case "date": return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null;
        case "dateTime":
        case "time": {
            const date = new Date(text.replace(" ", "T"));
            return Number.isNaN(date.getTime()) ? null : date.toISOString().replace(/\.\d{3}Z$/, "Z");
        }
        case "text": return text;
        default: return null;
    }
}

// Whether each parameter is shown, editable and must be filled, by column name.
export const parameterStates = (parameters: ProcessParameter[], resolve: VariableResolver): Record<string, FieldState> =>
    Object.fromEntries(parameters.map((parameter) => [parameter.columnName, {
        displayed: isDisplayed(parameter, resolve),
        editable: !(logicHolds(parameter.readOnlyLogic, resolve) ?? false),
        mandatory: isMandatory(parameter, resolve, false),
    }]));

const isEmpty = (value: RecordValue | undefined) => value === null || value === undefined || value === "";

// The names (`toName` for a range's upper value) of mandatory parameters left empty: both ends of
// a range must be filled, as `ProcessParameterPanel.validateParameters` checks.
export const missingParameters = (parameters: ProcessParameter[], values: RecordValues,
                                  states: Record<string, FieldState>): string[] =>
    parameters
        .filter((parameter) => states[parameter.columnName]?.mandatory)
        .flatMap((parameter) => parameter.range
            ? [parameter.columnName, toName(parameter.columnName)] : [parameter.columnName])
        .filter((name) => isEmpty(values[name]));

// The values sent to run the process: a lookup by its id, a range's upper value as `<name>_to`.
// Every parameter with a value is sent, shown or not, as `ProcessParameterPanel.saveParameters`
// does; an empty one is left out, so the process sees it as not given.
export const runParameters = (parameters: ProcessParameter[], values: RecordValues): ProcessRun["parameters"] => {
    const sent: ProcessRun["parameters"] = {};
    const put = (name: string, value: RecordValue | undefined) => {
        if(isEmpty(value)) return;
        sent[name] = typeof value === "object" && value !== null ? value.id : value as string | number | boolean;
    };
    for(const parameter of parameters) {
        put(parameter.columnName, values[parameter.columnName]);
        if(parameter.range) put(parameter.columnName + "_to", values[toName(parameter.columnName)]);
    }
    return sent;
}

// Whether the process runs as soon as it opens, as ZK's `AbstractProcessDialog.init` decides: with
// no parameters, when the opener asks (a window's Print) or ShowHelp is "N"; with ShowHelp "S",
// when its defaults fill every mandatory parameter.
export const startsAtOnce = (definition: ProcessDefinition, values: RecordValues, context: Context,
                             today: string, asked: boolean): boolean => {
    if(definition.formId !== undefined) return false;
    const { parameters } = definition;
    if(definition.showHelp === "S") {
        const states = parameterStates(parameters, parameterResolver(values, context, today));
        return missingParameters(parameters, values, states).length === 0;
    }
    return parameters.length === 0 && (asked || definition.showHelp === "N");
}

// Today as a date value, in the browser's time zone.
export const todayText = (now: Date = new Date()): string =>
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

// A process's values as its saved runs keep them, and back, as ZK's `ProcessParameterPanel` saves and
// loads them, so each UI reads what the other saved. Plain TypeScript.

import type {StoredParameter, StoredReportOptions, StoredRun} from "../../rest/processRuns";
import {DISPLAY_TYPE, type ProcessParameter, type RecordValue} from "../../rest/types";
import {contextText, formatValue, valueKind, type RecordValues} from "../../windowKit/domain/fieldValue";
import type {FieldState} from "../../windowKit/domain/fieldLogic";
import {toName} from "./parameterValues";
import {t} from "../../registry/translate";

const twoDigits = (part: number) => String(part).padStart(2, "0");
const dayText = (date: Date) => `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
const instant = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, "Z");

// A day is kept as the moment it starts.
const dayStart = (day: string): string => {
    const [ year, month, date ] = day.slice(0, 10).split("-").map(Number);
    return instant(new Date(year, month - 1, date));
}

// The day a moment starts: the browser's, or when that isn't midnight here (the server is in another
// time zone) the day whose start is nearest.
export const dayOf = (text: string): string => {
    const moment = new Date(text);
    if(moment.getHours() === 0 && moment.getMinutes() === 0) return dayText(moment);
    return new Date(moment.getTime() + (12 * 60 - 1) * 60000).toISOString().slice(0, 10);
}

type Column = "text" | "number" | "date";

const store = (parameter: ProcessParameter, value: RecordValue | undefined): [Column, string | number] | undefined => {
    if(value === null || value === undefined || value === "") return undefined;
    switch(valueKind(parameter.displayType)) {
        case "number": return ["number", Number(value)];
        case "date": return ["date", dayStart(String(value))];
        case "dateTime":
        case "time": return ["date", String(value)];
        case "lookup": {
            const id = typeof value === "object" ? value.id : value;
            return typeof id === "number" ? ["number", id] : ["text", String(id)];
        }
        default: return ["text", contextText(value)];
    }
}

// Only the parameters with a value; a file's isn't kept.
export const toStoredParameters = (parameters: ProcessParameter[], values: RecordValues, locale?: string): StoredParameter[] =>
    parameters.filter((parameter) => parameter.displayType !== DISPLAY_TYPE.fileName).flatMap((parameter) => {
        const from = values[parameter.columnName];
        const to = parameter.range ? values[toName(parameter.columnName)] : undefined;
        const stored = store(parameter, from);
        const storedTo = store(parameter, to);
        if(!stored && !storedTo) return [];
        return [{
            name: parameter.columnName,
            ...(stored && { [stored[0]]: stored[1], info: formatValue(parameter, from, locale) || undefined }),
            ...(storedTo && { [storedTo[0] + "To"]: storedTo[1], infoTo: formatValue(parameter, to, locale) || undefined }),
        }];
    });

const load = (parameter: ProcessParameter, text: string | undefined, number: number | undefined, date: string | undefined): RecordValue => {
    const kind = valueKind(parameter.displayType);
    if(date !== undefined) return kind === "date" ? dayOf(date) : date;
    if(text !== undefined) {
        if(kind === "yesNo") return text === "Y";
        if(kind === "lookup") return { id: text, identifier: "" };
        return text;
    }
    if(number === undefined) return null;
    return kind === "lookup" ? { id: number, identifier: "" } : number;
}

// The values with a saved run's over them: what it doesn't have is emptied, what can't be changed stays.
// A 0 beside no other value is what the server puts for none, as ZK takes it.
export const withStored = (parameters: ProcessParameter[], values: RecordValues, states: Record<string, FieldState>,
                           stored: StoredParameter[]): RecordValues => {
    const next = { ...values };
    for(const parameter of parameters) {
        if(states[parameter.columnName]?.editable === false) continue;
        const saved = stored.find(({ name }) => name === parameter.columnName);
        const hasNumber = Boolean(saved?.number) || Boolean(saved?.numberTo);
        next[parameter.columnName] = saved ? load(parameter, saved.text, hasNumber ? saved.number : undefined, saved.date) : null;
        if(parameter.range) {
            next[toName(parameter.columnName)] = saved ? load(parameter, saved.textTo, hasNumber ? saved.numberTo : undefined, saved.dateTo) : null;
        }
    }
    return next;
}

export interface OfferedRun extends StoredRun {
    // What it is offered as.
    label: string;
    // It ran: it can be used, not saved over or deleted.
    lastRun: boolean;
}

const sameAs = (run: StoredRun, isReport: boolean): string => {
    const parameters = [...run.parameters].sort((a, b) => a.name.localeCompare(b.name))
        .map(({ name, text, textTo, number, numberTo, date, dateTo }) =>
            [name, text, textTo, number || undefined, numberTo || undefined, date, dateTo]);
    const options: (StoredReportOptions[keyof StoredReportOptions])[] = isReport ? [run.reportType, run.printFormatId, run.isSummary] : [];
    return JSON.stringify([parameters, options]);
}

// The saved ones, then the last runs that differ from those before them, up to `count`.
export const offeredRuns = (saved: StoredRun[], ran: StoredRun[], count: number, isReport: boolean, formatCreated: (created: string) => string): OfferedRun[] => {
    const seen = new Set(saved.map((run) => sameAs(run, isReport)));
    const last: OfferedRun[] = [];
    for(const run of ran) {
        if(last.length >= count) break;
        const key = sameAs(run, isReport);
        if(seen.has(key)) continue;
        seen.add(key);
        last.push({ ...run, label: t("Last Run {0}", formatCreated(run.created)), lastRun: true });
    }
    return [...saved.map((run) => ({ ...run, label: run.name ?? "", lastRun: false })), ...last];
}

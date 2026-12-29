// What ZK's record info popup (WRecordInfo, RecordTimeLinePanel) shows of a record. Plain TypeScript.

import runEnvRequest from "../../env/runEnvRequest";
import {queryLookupTable, toLookupChoices} from "../../rest/lookups";
import {ACTIVE_OR_NOT} from "../../rest/models";
import {getChangeLog, getLoggedColumns, type ChangeLogEntry, type LoggedColumn, type RecordAudit} from "../../rest/recordInfo";
import type {ListValue} from "../../rest/references";
import {DISPLAY_TYPE, type InfoColumn, type ModelRecord, type TabDefinition} from "../../rest/types";
import {contextText, formatDate, formatDateTime, formatNumber, valueKind, type RecordValues} from "../../windowKit/domain/fieldValue";
import {listValues} from "../../windowKit/domain/listValues";
import {lookupSource} from "../../windowKit/domain/lookups";
import plainField from "../../windowKit/domain/plainField";

// The record the popup is for.
export interface RecordInfoSubject {
    tab: Pick<TabDefinition, "tableId" | "tableName" | "keyColumnName" | "fields">;
    recordId?: number;
    uid?: string;
    values: RecordValues;
}

// The record's key columns and their values: its own, or where it has none those of its parents.
const keyValues = ({ tab, recordId, values }: RecordInfoSubject): [string, string][] => {
    if(tab.keyColumnName) return [[tab.keyColumnName, String(recordId ?? "")]];
    return tab.fields.filter((field) => field.parent).map((field) => [field.columnName, contextText(values[field.columnName])]);
}

// The text at the popup's top: who and when, the table, the key and the UUID.
export const recordInfoText = (subject: RecordInfoSubject, audit: RecordAudit, locale?: string): string => {
    const lines = [`Created By: ${audit.createdBy} - ${formatDateTime(audit.created, locale)}`];
    if(audit.created !== audit.updated || audit.createdBy !== audit.updatedBy)
        lines.push(`Updated By: ${audit.updatedBy} - ${formatDateTime(audit.updated, locale)}`);
    lines.push("", subject.tab.tableName);
    const keys = keyValues(subject);
    if(keys.length > 0) lines.push(keys.map(([column, value]) => `${column}=${value}`).join(" - "));
    const uid = audit.uid ?? subject.uid;
    if(uid) lines.push(`${subject.tab.tableName}_UU=${uid}`);
    return lines.join("\n");
}

// What Copy SELECT copies.
export const recordSelect = (subject: RecordInfoSubject, uid = subject.uid): string => {
    const { tab, recordId } = subject;
    const where = tab.keyColumnName && recordId !== undefined ? `${tab.keyColumnName}=${recordId}` : `${tab.tableName}_UU='${uid}'`;
    return `SELECT * FROM ${tab.tableName} WHERE ${where}`;
}

// The names of what lookup columns' logged values point to, by column id and logged value.
export type LoggedNames = Map<number, Map<string, string>>;

// A logged value as ZK shows it. ZK shows a date with its time in the change log, but not in the timeline.
export const loggedText = (column: LoggedColumn | undefined, value: string | null, names: LoggedNames, locale?: string,
                           dateOnly = false): string => {
    if(value === null) return "";
    if(!column) return value;
    if(column.displayType === DISPLAY_TYPE.yesNo) return value === "true" || value === "Y" ? "Yes" : "No";
    switch(valueKind(column.displayType)) {
        case "number": {
            if(column.displayType === DISPLAY_TYPE.id || value.trim() === "" || Number.isNaN(Number(value))) return value;
            const whole = column.displayType === DISPLAY_TYPE.integer || column.displayType === DISPLAY_TYPE.amount;
            return formatNumber(Number(value), whole ? column.displayType : DISPLAY_TYPE.number, locale);
        }
        // Logged as "2026-12-29 11:20:40.0", the server's own time: shown as it is.
        case "date": return dateOnly ? formatDate(value, locale) : formatDateTime(value.replace(" ", "T"), locale);
        case "dateTime": return formatDateTime(value.replace(" ", "T"), locale);
        default: return names.get(column.id)?.get(value) ?? value;
    }
}

export interface ChangeLog {
    entries: ChangeLogEntry[];
    columns: Map<number, LoggedColumn>;
    names: LoggedNames;
}

const LIST_TYPES: Set<number> = new Set([DISPLAY_TYPE.list, DISPLAY_TYPE.payment]);
const TABLE_TYPES: Set<number> = new Set([DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.search]);
// Few enough ids for a request's address.
const CHUNK = 200;

const namesOf = async (column: LoggedColumn, values: string[]): Promise<Map<string, string>> => {
    if(LIST_TYPES.has(column.displayType)) {
        const list = column.referenceValueId === undefined ? [] : await listValues(column.referenceValueId);
        return new Map(list.map(({ value, name }) => [value, name]));
    }
    const ids = values.filter((value) => /^\d+$/.test(value));
    const source = ids.length === 0 ? undefined : await lookupSource(
        { ...plainField(column.id, column.columnName, column.name, column.displayType), referenceValueId: column.referenceValueId });
    if(!source) return new Map();
    const names = new Map<string, string>();
    for(let start = 0; start < ids.length; start += CHUNK) {
        const chunk = ids.slice(start, start + CHUNK);
        const page = await runEnvRequest((authToken) => queryLookupTable(authToken, source, {
            select: source.displayColumns.map(({ name }) => name), orderBy: [], top: chunk.length,
            filter: `${source.keyColumn} in (${chunk.join(",")}) and ${ACTIVE_OR_NOT}`,
        }));
        for(const choice of toLookupChoices(source, page)) names.set(String(choice.id), choice.name);
    }
    return names;
}

export const loadChangeLog = async (tableId: number, recordId: number | undefined, uid: string | undefined, columnId?: number): Promise<ChangeLog> => {
    const entries = await runEnvRequest((authToken) => getChangeLog(authToken, tableId, recordId, uid, columnId));
    const logged = await runEnvRequest((authToken) => getLoggedColumns(authToken, [...new Set(entries.map((entry) => entry.columnId))]));
    const lookups = logged.filter(({ displayType }) => LIST_TYPES.has(displayType) || TABLE_TYPES.has(displayType));
    const names = await Promise.all(lookups.map(async (column): Promise<[number, Map<string, string>]> => {
        const values = entries.filter((entry) => entry.columnId === column.id).flatMap((entry) => [entry.oldValue, entry.newValue]);
        // A table the role can't read leaves its values as they are logged.
        return [column.id, await namesOf(column, [...new Set(values.filter((value) => value !== null))]).catch(() => new Map<string, string>())];
    }));
    return { entries, columns: new Map(logged.map((column) => [column.id, column])), names: new Map(names) };
}

export const CHANGE_LOG_COLUMNS: InfoColumn[] = [["name", "Name"], ["newValue", "New Value"], ["oldValue", "Old Value"],
    ["updatedBy", "Updated By"], ["updated", "Updated"], ["column", "Column"]]
    .map(([columnName, name], index) => ({ ...plainField(index + 1, columnName, name, DISPLAY_TYPE.string), queryOperator: "=" }));

// Those of one field's change log.
export const FIELD_CHANGE_LOG_COLUMNS = CHANGE_LOG_COLUMNS.filter(({ columnName }) => columnName !== "name" && columnName !== "column");

// The change log's rows, for `CHANGE_LOG_COLUMNS`.
export const changeLogRows = ({ entries, columns, names }: ChangeLog, isSOTrx: boolean, locale?: string): ModelRecord[] =>
    entries.map((entry, index) => {
        const column = columns.get(entry.columnId);
        return { id: index, values: {
            name: (!isSOTrx && column?.purchaseName) || (column?.name ?? ""),
            newValue: loggedText(column, entry.newValue, names, locale),
            oldValue: loggedText(column, entry.oldValue, names, locale),
            updatedBy: entry.updatedBy,
            updated: formatDateTime(entry.updated, locale),
            column: column?.columnName ?? "",
        } };
    });

// One card of the timeline: the changes saved together, a document action, or the record's creation.
export interface Activity {
    user: string;
    date: string;
    // "Complete" of "Complete Sales Order"; none for the rest.
    docAction?: string;
    // What was created, or the document acted on.
    subject?: string;
    changes?: { field: string; oldValue: string; newValue: string }[];
}

// The document action a change of status shows (RecordTimeLinePanel.buildDocActionMessage); none for others.
export const statusAction = (from: string, to: string): string | undefined => {
    switch(to) {
        case "CO": return "CO";
        case "AP": return "AP";
        case "VO": return "VO";
        case "RE": return "RA";
        case "NA": return "RJ";
        case "IP": return from === "CO" ? "RE" : from === "DR" || from === "IN" ? "PR" : undefined;
        case "CL": return "CL";
        case "IN": return "IN";
        default: return undefined;
    }
}

// Where the statuses changed in one save start and end. They are logged at the same moment, so when
// they make one chain (Drafted to In Progress to Completed) that says so rather than their order.
const statusChange = (entries: ChangeLogEntry[]): { from: string | null; to: string | null } | undefined => {
    if(entries.length === 0) return undefined;
    const from = entries.map((entry) => entry.oldValue).filter((status) => !entries.some((entry) => entry.newValue === status));
    const to = entries.map((entry) => entry.newValue).filter((status) => !entries.some((entry) => entry.oldValue === status));
    return from.length === 1 && to.length === 1 ? { from: from[0], to: to[0] }
        : { from: entries[entries.length - 1].oldValue, to: entries[0].newValue };
}

export interface TimelineNames {
    // The fields shown for the record, by column name: only their changes are told.
    fields: Map<string, string>;
    windowName: string;
    // What the record is: the window's name in its first tab, else the tab's.
    recordName: string;
    docActions: ListValue[];
    docStatuses: ListValue[];
}

// The record's life, the latest first: a card for each save that changed a shown field, or its
// document status, and its creation last.
export const toTimeline = ({ entries, columns, names }: ChangeLog, audit: RecordAudit, shown: TimelineNames, locale?: string): Activity[] => {
    const saves: ChangeLogEntry[][] = [];
    const ordered = [...entries].sort((a, b) => b.created.localeCompare(a.created) || a.trxName.localeCompare(b.trxName));
    for(const entry of ordered) {
        const last = saves[saves.length - 1];
        if(last && last[0].trxName === entry.trxName) last.push(entry);
        else saves.push([entry]);
    }
    const activities = saves.flatMap((save): Activity[] => {
        const { createdBy: user, created: date } = save[save.length - 1];
        const status = statusChange(save.filter((entry) => columns.get(entry.columnId)?.columnName === "DocStatus"));
        if(status?.from && status.to) {
            const action = statusAction(status.from, status.to);
            // A reversal is named by the status it gives.
            const docAction = action === "RA" ? shown.docStatuses.find(({ value }) => value === "RE")?.name
                : shown.docActions.find(({ value }) => value === action)?.name;
            return docAction ? [{ user, date, docAction, subject: shown.windowName }] : [];
        }
        const changes = save.flatMap((entry) => {
            const column = columns.get(entry.columnId);
            const field = column && shown.fields.get(column.columnName);
            if(field === undefined || column?.columnName === "DocAction" || column?.columnName === "DocStatus") return [];
            return [{ field, oldValue: loggedText(column, entry.oldValue, names, locale, true),
                newValue: loggedText(column, entry.newValue, names, locale, true) }];
        });
        return changes.length > 0 ? [{ user, date, changes }] : [];
    });
    return [...activities, { user: audit.createdBy, date: audit.created, subject: shown.recordName }];
}

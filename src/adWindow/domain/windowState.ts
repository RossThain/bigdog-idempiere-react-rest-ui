// An open window's records: per tab, the current record, the values being edited and which
// columns changed. What `GridTab` and its table model keep in iDempiere. Plain TypeScript: every
// function returns a new state and leaves the old one as it was.

import type {Context} from "../../env/context";
import {NO_RECORD} from "../../rest/raw";
import {DISPLAY_TYPE, type FieldDefinition, type ModelRecord, type RecordValue, type WindowDefinition} from "../../rest/types";
import type {RecordValues} from "../../windowKit/domain/fieldValue";

export interface TabState {
    // The current record as the server last gave it; null for a new record, or when there is none.
    saved: ModelRecord | null;
    // The current values, with any edits.
    values: RecordValues;
    // Columns whose value differs from the saved one, in the order they were first changed.
    changed: string[];
    // The columns the user set, as against the server's defaults and callouts. Only these are sent:
    // the server works the rest out again, as ZK's callouts do. Sending a value a callout set would
    // overwrite what the server's callouts set from a later edit (an old product's UOM and price
    // after a new product, say), as the server applies values in the tab's field order.
    edited: string[];
    // A new record, not saved yet.
    isNew: boolean;
    // A new record's columns filled from the record above it (inheritedDefaults): sent like the edited
    // ones, but not something the user typed.
    inherited?: string[];
}

export interface WindowState {
    definition: WindowDefinition;
    // Values set when the window opens, such as IsSOTrx from the menu entry.
    context: Context;
    // One per tab, in the definition's order.
    tabs: TabState[];
}

const EMPTY_TAB: TabState = { saved: null, values: {}, changed: [], edited: [], isNew: false };

export const createWindowState = (definition: WindowDefinition, context: Context = {}): WindowState => ({
    definition,
    context,
    tabs: definition.tabs.map(() => EMPTY_TAB),
});

// The tab above this one: the nearest one before it with a lower level.
export const parentTabIndex = (definition: WindowDefinition, tabIndex: number): number | undefined => {
    const level = definition.tabs[tabIndex].tabLevel;
    for(let index = tabIndex - 1; index >= 0; index--) {
        if(definition.tabs[index].tabLevel < level) return index;
    }
    return undefined;
}

// The tabs one level below this one, up to the next tab at its level or above: its detail tabs.
export const childTabIndexes = (definition: WindowDefinition, tabIndex: number): number[] => {
    const level = definition.tabs[tabIndex].tabLevel;
    const children: number[] = [];
    for(let index = tabIndex + 1; index < definition.tabs.length; index++) {
        const tabLevel = definition.tabs[index].tabLevel;
        if(tabLevel <= level) break;
        if(tabLevel === level + 1) children.push(index);
    }
    return children;
}

// This tab, then its parent, and so on up to the first tab.
export const tabChain = (definition: WindowDefinition, tabIndex: number): number[] => {
    const chain: number[] = [];
    for(let index: number | undefined = tabIndex; index !== undefined; index = parentTabIndex(definition, index)) {
        chain.push(index);
    }
    return chain;
}

// Shows a record in a tab, or none. The tabs below it belonged to the old record, so they empty.
export const setRecord = (state: WindowState, tabIndex: number, record: ModelRecord | null): WindowState =>
    replaceTab(state, tabIndex, record ? { saved: record, values: { ...record.values }, changed: [], edited: [], isNew: false } : EMPTY_TAB);

// Starts a new record in a tab, with the values given (defaults, for now from the caller).
// `copied`: values taken from another record (Copy Record), sent on save as if typed.
export const newRecord = (state: WindowState, tabIndex: number, values: RecordValues = {},
                          copied: RecordValues = {}, inherited: RecordValues = {}): WindowState =>
    replaceTab(state, tabIndex, { saved: null, values: { ...values, ...inherited, ...copied },
        changed: [...new Set([...Object.keys(values), ...Object.keys(inherited), ...Object.keys(copied)])],
        edited: Object.keys(copied), isNew: true, inherited: Object.keys(inherited) });

export const setValue = (state: WindowState, tabIndex: number, columnName: string, value: RecordValue,
                         byUser = true): WindowState => {
    const tab = state.tabs[tabIndex];
    const original = tab.saved?.values[columnName] ?? null;
    const unchanged = sameValue(value, original) && !tab.isNew;
    const changed = unchanged
        ? tab.changed.filter((name) => name !== columnName)
        : tab.changed.includes(columnName) ? tab.changed : [...tab.changed, columnName];
    const edited = unchanged ? tab.edited.filter((name) => name !== columnName)
        : byUser && !tab.edited.includes(columnName) ? [...tab.edited, columnName] : tab.edited;
    const tabs = [...state.tabs];
    tabs[tabIndex] = { ...tab, values: { ...tab.values, [columnName]: value }, changed, edited };
    return { ...state, tabs };
}

// A value the server's defaults or callouts set: shown and counted as a change, not sent back.
export const applyServerValues = (state: WindowState, tabIndex: number, values: RecordValues): WindowState => {
    let next = state;
    for(const [columnName, value] of Object.entries(values)) {
        if(!sameValue(value, next.tabs[tabIndex].values[columnName] ?? null)) next = setValue(next, tabIndex, columnName, value, false);
    }
    return next;
}

const LOOKUP_TYPES: Set<number> = new Set([DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.search]);

// What a dry run answered, with the lookups its callouts emptied, such as the address of a partner that
// has none. The server leaves out both empty fields and those its display logic hides: only a field
// with no display logic is known to be empty. What the user set stays.
export const withEmptied = (state: WindowState, tabIndex: number, answered: RecordValues): RecordValues => {
    const { edited, values } = state.tabs[tabIndex];
    const emptied = state.definition.tabs[tabIndex].fields.filter((field) => LOOKUP_TYPES.has(field.displayType) && field.displayed
        && field.displayLogic === "" && !field.key && !field.encrypted && !(field.columnName in answered)
        && !edited.includes(field.columnName) && (values[field.columnName] ?? null) !== null);
    return { ...answered, ...Object.fromEntries(emptied.map((field) => [field.columnName, null])) };
}

// Drops a tab's edits: back to the saved record, or to none for a new one.
export const undo = (state: WindowState, tabIndex: number): WindowState =>
    setRecord(state, tabIndex, state.tabs[tabIndex].saved);

export const isDirty = (tab: TabState) => tab.changed.length > 0;

// Whether anything the user did would be lost: a new record with only its defaults isn't, as ZK's
// `needSave` with onlyRealChange.
export const hasEdits = (state: WindowState): boolean => state.tabs.some(isEdited);

const isEdited = (tab: TabState) => tab.isNew ? tab.edited.length > 0 : isDirty(tab);

// What to ask before saving a tab's record, as `AbstractADWindowContent.onSaveCallback`: with the tab's
// warning if it has one, else when moving on (`navigating`) with Automatic Commit off. Undefined to
// save without asking. A line each.
export const saveQuestion = (state: WindowState, tabIndex: number, navigating: boolean, autoCommit: boolean): string[] | undefined => {
    const warning = state.definition.tabs[tabIndex].commitWarning;
    if(!isEdited(state.tabs[tabIndex]) || !warning && (autoCommit || !navigating)) return undefined;
    return ["Do you want to save changes?", ...(warning?.trim().split(/\r?\n/) ?? [])];
}

// What to send to the server: what the user set, and what a new record took from the one above.
export const editedValues = (tab: TabState): RecordValues =>
    Object.fromEntries([...new Set([...tab.inherited ?? [], ...tab.edited])].map((name) => [name, tab.values[name] ?? null]));

// The fields that hold a record's id.
const ID_TYPES: Set<number> = new Set([DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.search, DISPLAY_TYPE.location,
    DISPLAY_TYPE.locator, DISPLAY_TYPE.account, DISPLAY_TYPE.productAttribute]);

// The same as the server reads them: an emptied lookup isn't sent as null.
export const sentValues = (fields: Pick<FieldDefinition, "columnName" | "displayType">[], tab: TabState): RecordValues => {
    const idColumns = new Set(fields.filter((field) => ID_TYPES.has(field.displayType)).map((field) => field.columnName));
    return Object.fromEntries(Object.entries(editedValues(tab))
        .map(([name, value]) => [name, value === null && idColumns.has(name) ? NO_RECORD : value]));
}

export const changedValues = (tab: TabState): RecordValues =>
    Object.fromEntries(tab.changed.map((name) => [name, tab.values[name] ?? null]));

// A tab's record as the server now has it, keeping the tabs below: after a detail record is saved,
// its parent's totals and status may have changed. Edits not saved yet are kept over it.
export const refreshRecord = (state: WindowState, tabIndex: number, record: ModelRecord): WindowState => {
    const tab = state.tabs[tabIndex];
    if(tab.isNew || tab.saved?.id !== record.id) return state;
    const tabs = [...state.tabs];
    tabs[tabIndex] = { ...tab, saved: record, values: { ...record.values, ...changedValues(tab) } };
    return { ...state, tabs };
}

// Lookups are the same when their ids are.
export const sameValue = (a: RecordValue, b: RecordValue): boolean => {
    if(a !== null && b !== null && typeof a === "object" && typeof b === "object") return a.id === b.id;
    return a === b;
}

// Puts a tab's new state in, and empties the tabs below it.
const replaceTab = (state: WindowState, tabIndex: number, tab: TabState): WindowState => {
    const tabs = [...state.tabs];
    tabs[tabIndex] = tab;
    const level = state.definition.tabs[tabIndex].tabLevel;
    for(let index = tabIndex + 1; index < tabs.length && state.definition.tabs[index].tabLevel > level; index++) {
        tabs[index] = EMPTY_TAB;
    }
    return { ...state, tabs };
}

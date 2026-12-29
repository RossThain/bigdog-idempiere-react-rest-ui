// ZK's quick entry (WQuickEntry): a few fields of a window's first tab and of its detail tabs, to add or
// change a record without opening the window. Plain TypeScript.

import type {Context} from "../../env/context";
import {DISPLAY_TYPE, type FieldDefinition, type ModelRecord, type TabDefinition, type WindowDefinition} from "../../rest/types";
import type {FieldState} from "../../windowKit/domain/fieldLogic";
import {isEmptyValue} from "../../windowKit/domain/fieldValue";
import {fieldState} from "./fieldState";
import {parentTabIndex, type WindowState} from "./windowState";

export interface QuickEntryTab {
    index: number;
    tab: TabDefinition;
    fields: FieldDefinition[];
}

const LEFT_OUT: Set<number> = new Set([DISPLAY_TYPE.button, DISPLAY_TYPE.binary, DISPLAY_TYPE.id]);

// The tabs with quick entry fields, the first tab before those right under it.
export const quickEntryTabs = (definition: WindowDefinition): QuickEntryTab[] => definition.tabs
    .map((tab, index) => ({ index, tab, fields: tab.fields.filter((field) => field.quickEntry && !LEFT_OUT.has(field.displayType)) }))
    .filter(({ index, fields }) => fields.length > 0 && (index === 0 || parentTabIndex(definition, index) === 0));

// A detail tab is read-only under a record not saved yet, but here both are filled in together.
export const quickFieldState = (state: WindowState, tabIndex: number, field: FieldDefinition, loginContext: Context): FieldState =>
    fieldState(tabIndex === 0 ? state : { ...state, tabs: state.tabs.map((tab, index) => index === 0 ? { ...tab, isNew: false } : tab) },
        tabIndex, field, loginContext);

// Whether a tab's record is to be saved: a new main record, or one something was typed in.
export const isToSave = (state: WindowState, tabIndex: number): boolean =>
    state.tabs[tabIndex].edited.length > 0 || (tabIndex === 0 && state.tabs[0].isNew);

// The fields still to fill, of the records to save.
export const missingQuickFields = (state: WindowState, tabs: QuickEntryTab[], loginContext: Context): { tabIndex: number; field: FieldDefinition }[] =>
    tabs.filter(({ index }) => isToSave(state, index)).flatMap(({ index, fields }) => fields.flatMap((field) => {
        const { displayed, mandatory } = quickFieldState(state, index, field, loginContext);
        return displayed && mandatory && isEmptyValue(field, state.tabs[index].values[field.columnName]) ? [{ tabIndex: index, field }] : [];
    }));

// A tab's record as saved, keeping what is typed in the tabs under it.
export const withSaved = (state: WindowState, tabIndex: number, record: ModelRecord): WindowState => ({
    ...state,
    tabs: state.tabs.map((tab, index) => index === tabIndex
        ? { saved: record, values: { ...tab.values, ...record.values }, changed: [], edited: [], isNew: false } : tab),
});

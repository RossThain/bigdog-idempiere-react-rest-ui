// Whether a field is shown, can be edited and must be filled, for a tab's current record: a port of
// `GridField.isDisplayed`, `isEditable` and `isMandatory`, and of `GridTab.isDisplayed` and
// `isReadOnly`. Plain TypeScript.
//
// Left to the server, which checks them again on save: role access to the record and column, and
// `@SQL=` logic, which can't run here. A field whose logic is `@SQL=` is treated as having none.

import type {Context} from "../../env/context";
import {DISPLAY_TYPE, type FieldDefinition} from "../../rest/types";
import type {VariableResolver} from "../../windowKit/domain/logicEvaluator";
import {isDisplayed, isMandatory, logicHolds, type FieldState} from "../../windowKit/domain/fieldLogic";
import {isEmptyValue} from "../../windowKit/domain/fieldValue";
import {windowResolver} from "./windowContext";
import {parentTabIndex, type WindowState} from "./windowState";

// AD_Reference_ID of a button (`DisplayType.Button`).
const BUTTON = DISPLAY_TYPE.button;

export const fieldState = (state: WindowState, tabIndex: number, field: FieldDefinition, loginContext: Context): FieldState => {
    const resolve = windowResolver(state, tabIndex, loginContext);
    return {
        displayed: isDisplayed(field, resolve),
        editable: isEditable(state, tabIndex, field, resolve),
        mandatory: isMandatory(field, resolve, true),
    };
}

// Every field of a tab, by column name.
export const tabFieldStates = (state: WindowState, tabIndex: number, loginContext: Context): Record<string, FieldState> =>
    Object.fromEntries(state.definition.tabs[tabIndex].fields
        .map((field) => [field.columnName, fieldState(state, tabIndex, field, loginContext)]));

export const isTabDisplayed = (state: WindowState, tabIndex: number, loginContext: Context): boolean =>
    logicHolds(state.definition.tabs[tabIndex].displayLogic, windowResolver(state, tabIndex, loginContext)) ?? true;

// A tab is read-only by its definition or logic, and while the record above it is new and unsaved.
export const isTabReadOnly = (state: WindowState, tabIndex: number, loginContext: Context): boolean =>
    tabReadOnly(state, tabIndex, windowResolver(state, tabIndex, loginContext));

const tabReadOnly = (state: WindowState, tabIndex: number, resolve: VariableResolver): boolean => {
    const tab = state.definition.tabs[tabIndex];
    if(tab.readOnly) return true;
    const parent = parentTabIndex(state.definition, tabIndex);
    if(parent !== undefined && state.tabs[parent].isNew) return true;
    return logicHolds(tab.readOnlyLogic, resolve) ?? false;
}

const isEditable = (state: WindowState, tabIndex: number, field: FieldDefinition, resolve: VariableResolver): boolean => {
    const tab = state.definition.tabs[tabIndex];
    const name = field.columnName;
    if(field.virtual) return false;
    if(name === "Posted" || (name === "Record_ID" && field.displayType === BUTTON)) return true;
    if(tab.readOnly || field.readOnly) return false;
    if(field.alwaysUpdateable) return true;
    if(logicHolds(field.alwaysUpdatableLogic, resolve)) return true;
    if(tabReadOnly(state, tabIndex, resolve)) return false;
    if(!field.updateable && !state.tabs[tabIndex].isNew) return false;
    if(name === tab.linkColumnName) return false;
    if(logicHolds(field.readOnlyLogic, resolve)) return false;
    // ZK reads "Y". The windows endpoints leave out fields that are hidden, so IsActive is often
    // missing here: only an explicit "N" makes the record inactive.
    const active = resolve("IsActive") !== "N";
    if(active && (name === "Processing" || name === "DocAction" || name === "GenerateTo")) return true;
    if(resolve("Processed") === "Y" || resolve("Processing") === "Y") return false;
    if(name === "IsActive") return true;
    if(!active) return false;
    return isDisplayed(field, resolve);
}

// The shown fields that must be filled and are empty, for a tab's current record. ZK checks these
// before it saves (`GridTable.getMandatory`) and names them; the server's own message doesn't.
export const missingMandatory = (state: WindowState, tabIndex: number, loginContext: Context): FieldDefinition[] => {
    const values = state.tabs[tabIndex].values;
    return state.definition.tabs[tabIndex].fields.filter((field) => {
        if(!isEmptyValue(field, values[field.columnName])) return false;
        const { displayed, mandatory } = fieldState(state, tabIndex, field, loginContext);
        return displayed && mandatory;
    });
}

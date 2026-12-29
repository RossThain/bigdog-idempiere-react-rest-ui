// Whether a field is shown and must be filled, from its logic and a resolver for its `@Variable@`s:
// the parts of `GridField.isDisplayed` and `isMandatory` that need no record state, so a window's
// tab and a process's parameters use the same rules. Plain TypeScript.
//
// `@SQL=` logic can't run here: a field whose logic is `@SQL=` is treated as having none.

import type {FieldDefinition} from "../../rest/types";
import {evaluateLogic, isSqlLogic, type VariableResolver} from "./logicEvaluator";

export interface FieldState {
    displayed: boolean;
    editable: boolean;
    mandatory: boolean;
}

export const isDisplayed = (field: FieldDefinition, resolve: VariableResolver): boolean => {
    if(!field.displayed) return false;
    return logicHolds(field.displayLogic, resolve) ?? true;
}

// `onTab` is false for a process parameter: the columns the server fills in on a record mean
// nothing there.
export const isMandatory = (field: FieldDefinition, resolve: VariableResolver, onTab: boolean): boolean => {
    if(logicHolds(field.mandatoryLogic, resolve)) return true;
    if(!field.mandatory || field.virtual) return false;
    // The server fills these in.
    const name = field.columnName;
    if(onTab && ((field.key && name.endsWith("_ID")) || name.startsWith("Created") || name.startsWith("Updated")
        || name === "Value" || name === "DocumentNo" || name === "M_AttributeSetInstance_ID")) return false;
    return isDisplayed(field, resolve);
}

// True or false for logic that can be evaluated here; undefined when there is none, or it is SQL.
export const logicHolds = (logic: string, resolve: VariableResolver): boolean | undefined => {
    if(logic === "" || isSqlLogic(logic)) return undefined;
    return evaluateLogic(logic, resolve);
}

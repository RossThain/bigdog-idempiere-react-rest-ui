import {createContext, useContext, type ComponentType, type CSSProperties} from "react";
import type {FieldDefinition, RecordValue} from "../rest/types";

// What edits or shows a window field. A resolver picks an editor for a field, from its display
// type, column or window, as iDempiere's `IEditorFactory` does. Resolvers are registered through
// FieldEditorProvider; the first that returns an editor wins, else the window's own choice by
// display type is used.
export interface FieldEditorProps {
    field: FieldDefinition;
    value: RecordValue;
    readOnly: boolean;
    mandatory: boolean;
    // The login language as a locale ("en-GB"), for numbers and dates.
    locale?: string;
    onValueChange?: (value: RecordValue) => void;
    // Several values chosen at once, as a search's info window with rows ticked gives them. The first
    // is the field's; a window adds a copy of the record for each of the others, as ZK's
    // GridTabDataBinder. Not given where only one can be taken: an editor then takes the first.
    onValuesChange?: (values: RecordValue[]) => void;
    // Sets another field of the record that the choice decides, as an attribute set instance taken
    // from stock sets its locator. A field the tab doesn't have is left alone.
    onFieldChange?: (columnName: string, value: RecordValue) => void;
    // The record's and window's context variables, for a lookup's validation rule.
    resolve?: (name: string) => string | undefined;
    // For a button: what pressing it does. Without one the button is shown disabled.
    onButtonClick?: () => void;
    // The field's dictionary style (AD_FieldStyle_ID), for the editor's own box.
    style?: CSSProperties;
}

export type FieldEditor = ComponentType<FieldEditorProps>;

export type FieldEditorResolver = (field: FieldDefinition, windowId: number) => FieldEditor | undefined;

export const FieldEditorContext = createContext<FieldEditorResolver[]>([]);

// The editor a registered resolver gives for this field, if any.
export const useRegisteredFieldEditor = (field: FieldDefinition, windowId: number): FieldEditor | undefined => {
    const resolvers = useContext(FieldEditorContext);
    for(const resolve of resolvers) {
        const editor = resolve(field, windowId);
        if(editor) return editor;
    }
    return undefined;
}

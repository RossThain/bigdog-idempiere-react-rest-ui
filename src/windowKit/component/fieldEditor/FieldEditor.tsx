import './fieldEditor.css'
import {createElement, Suspense} from "react";
import {useRegisteredFieldEditor, type FieldEditorProps} from "../../../registry/fieldEditors";
import {defaultFieldEditor} from "../../domain/fieldEditors";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "fieldEditor" as const;

export interface FieldEditorSlotProps extends FieldEditorProps {
    windowId: number;
}

// The editor for one field: a registered resolver's, else the window's own by display type. createElement, as
// ComponentRenderer does: the editor is chosen at render, not defined here.
const DefaultFieldEditor = ({ windowId, ...props }: FieldEditorSlotProps) => {
    const registered = useRegisteredFieldEditor(props.field, windowId);
    if(!registered) return createElement(defaultFieldEditor(props.field), props);
    // A plugin's editor may be lazy: the default shows, read-only, until it has loaded.
    return <Suspense fallback={createElement(defaultFieldEditor(props.field), { ...props, readOnly: true })}>
        {createElement(registered, props)}
    </Suspense>;
}

const FieldEditor = (props: FieldEditorSlotProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFieldEditor}
        props={props}
    />
}

FieldEditor.key = KEY;
FieldEditor.Default = DefaultFieldEditor;

export default FieldEditor;

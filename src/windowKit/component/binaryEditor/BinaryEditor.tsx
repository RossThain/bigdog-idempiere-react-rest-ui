import './binaryEditor.css'
import {useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IButton from "../../../components/button/IButton";
import {byteCount} from "../../domain/binaryContent";
import BinaryDialog from "../binaryDialog/BinaryDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "binaryEditor" as const;

// A file held in the field, as ZK's WBinaryEditor: a button with its size, "-" for none, which opens it to
// look at, save or change.
const DefaultBinaryEditor = ({ field, value, readOnly, onValueChange, style }: FieldEditorProps) => {
    const [ open, setOpen ] = useState(false);
    const content = typeof value === "string" ? value : "";
    return <>
        <IButton buttonType={readOnly || !onValueChange ? IButton.type.Muted : IButton.type.Primary} className={"fieldEditor " + KEY} style={style} title={field.description} aria-label={field.name}
                 disabled={content === "" && (readOnly || !onValueChange)} onClick={() => setOpen(true)}>
            {content === "" ? "-" : `#${byteCount(content)}`}
        </IButton>
        {open && <BinaryDialog title={field.name} content={content} readOnly={readOnly || !onValueChange} onClose={() => setOpen(false)}
                               onChange={(changed) => {
                                   setOpen(false);
                                   onValueChange?.(changed || null);
                               }} />}
    </>;
}

const BinaryEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultBinaryEditor}
        props={props}
    />
}

BinaryEditor.key = KEY;
BinaryEditor.Default = DefaultBinaryEditor;

export default BinaryEditor;

import './buttonEditor.css'
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IButton from "../../../components/button/IButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import useDocActionLabel from "../../domain/useDocActionLabel";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "buttonEditor" as const;

// The icons ZK gives some columns' buttons (`WButtonEditor.init`).
const ICONS: Record<string, Glyph> = {
    DocAction: GLYPH.process,
    PaymentRule: GLYPH.payment,
    CreateFrom: GLYPH.copy,
    Record_ID: GLYPH.zoom,
    Posted: GLYPH.book,
};

// A button that runs a process or a document action. Its label is the field's name, or the
// value's name when it has one; a document action's is "Document Action". It is enabled when the
// window gives it something to do. Blue and as wide as its cell, as ZK's form-button.
const DefaultButtonEditor = ({ field, value, readOnly, onButtonClick, style }: FieldEditorProps) => {
    const docAction = useDocActionLabel(field.columnName === "DocAction");
    const name = typeof value === "object" && value !== null && value.identifier ? value.identifier : field.name;
    const label = docAction === undefined ? "" : docAction || name;
    const icon = ICONS[field.columnName];
    return <IButton className="fieldEditor buttonEditor" style={style} buttonType={IButton.type.Primary}
                    disabled={readOnly || !onButtonClick} onClick={onButtonClick} title={field.description}>
        {icon && <IIcon glyph={icon} />}
        {label}
    </IButton>;
}

const ButtonEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultButtonEditor}
        props={props}
    />
}

ButtonEditor.key = KEY;
ButtonEditor.Default = DefaultButtonEditor;

export default ButtonEditor;

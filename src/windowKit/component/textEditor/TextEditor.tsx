import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IInput from "../../../components/input/IInput";
import ITextArea from "../../../components/textArea/ITextArea";
import {DISPLAY_TYPE} from "../../../rest/types";
import {formatValue} from "../../domain/fieldValue";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "textEditor" as const;

const MULTI_LINE: Set<number> = new Set([DISPLAY_TYPE.text, DISPLAY_TYPE.textLong, DISPLAY_TYPE.memo]);

// Text, one line or several: several for a text or memo type, or a field given more lines.
// Emptied, the value is null.
const DefaultTextEditor = ({ field, value, readOnly, locale, onValueChange, style }: FieldEditorProps) => {
    const text = formatValue(field, value, locale);
    const change = (next: string) => onValueChange?.(next === "" ? null : next);
    if(MULTI_LINE.has(field.displayType) || field.numLines > 1) {
        return <ITextArea className="fieldEditor" style={style} value={text} readOnly={readOnly} rows={Math.max(field.numLines, 2)}
                          maxLength={field.fieldLength || undefined} placeholder={field.placeholder}
                          onTextChange={change} />;
    }
    return <IInput className="fieldEditor" style={style} value={text} readOnly={readOnly} placeholder={field.placeholder}
                   maxLength={field.fieldLength || undefined} onInputChange={change} />;
}

const TextEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultTextEditor}
        props={props}
    />
}

TextEditor.key = KEY;
TextEditor.Default = DefaultTextEditor;

export default TextEditor;

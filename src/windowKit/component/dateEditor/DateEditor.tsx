import {useRef, useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IInput from "../../../components/input/IInput";
import {formatValue, valueKind} from "../../domain/fieldValue";
import {fromLocalDateTime, parseDate, toLocalDateTime} from "../../domain/parseValue";
import DatePickerButton from "../datePickerButton/DatePickerButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import "./dateEditor.css";

const KEY = "dateEditor" as const;

// A date, date and time, or time. Read-only it is shown in the login language's format. A date is
// typed as in ZK's date box ("1212" or "12/12" for 12 December this year), read when Enter is pressed
// or the field is left, or chosen from the browser's calendar through the button. A date and time is
// still the browser's own picker.
const DefaultDateEditor = ({ field, value, readOnly, locale, onValueChange, style }: FieldEditorProps) => {
    const kind = valueKind(field.displayType);
    // The text being typed, or null when not editing.
    const [ draft, setDraft ] = useState<string | null>(null);
    const picker = useRef<HTMLInputElement>(null);
    if(readOnly || !onValueChange || kind === "time") {
        return <IInput className="fieldEditor dateEditor" style={style} value={formatValue(field, value, locale)} readOnly />;
    }
    const text = typeof value === "string" ? value : "";
    if(kind === "date") {
        const day = text.slice(0, 10);
        const commit = () => {
            if(draft === null) return;
            const parsed = parseDate(draft, locale);
            if(parsed !== undefined && parsed !== (day || null)) onValueChange(parsed);
            setDraft(null);
        };
        return (
            <div className="dateEditor-box">
                <IInput className="fieldEditor dateEditor" style={style} value={draft ?? formatValue(field, value, locale)}
                        onInputChange={setDraft}
                        onBlur={commit}
                        onKeyDown={(event) => { if(event.key === "Enter") commit(); }} />
                <DatePickerButton onMouseDown={(event) => event.preventDefault()}
                                  onClick={() => picker.current?.showPicker()} />
                {/* The browser's calendar, opened by the button; never seen itself. */}
                <input ref={picker} className="dateEditor-picker" type="date" tabIndex={-1} aria-hidden value={day}
                       onChange={(event) => onValueChange(event.target.value === "" ? null : event.target.value)} />
            </div>
        );
    }
    return <IInput className={text ? "fieldEditor dateEditor" : "fieldEditor dateEditor empty"} style={style}
                   type="datetime-local" value={text ? toLocalDateTime(text) : ""}
                   onInputChange={(next) => onValueChange(fromLocalDateTime(next))} />;
}

const DateEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultDateEditor}
        props={props}
    />
}

DateEditor.key = KEY;
DateEditor.Default = DefaultDateEditor;

export default DateEditor;

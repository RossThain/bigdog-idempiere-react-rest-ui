import './numberEditor.css'
import {useRef, useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IInput from "../../../components/input/IInput";
import {GLYPH} from "../../../components/icon/glyphs";
import {MEDIA, useMediaQuery} from "../../../theme/media";
import {DISPLAY_TYPE} from "../../../rest/types";
import {formatValue} from "../../domain/fieldValue";
import {parseNumber, plainNumber} from "../../domain/parseValue";
import CalculatorPopup from "../calculatorPopup/CalculatorPopup";
import LookupSearchButton from "../lookupSearchButton/LookupSearchButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "numberEditor" as const;

// A number, amount, quantity or price, formatted for its type and aligned right. While it has the
// focus it shows the plain number to edit; leaving it sets the value. Its button opens a calculator,
// as ZK's `NumberBox`, which leaves the button out on a phone or tablet.
const DefaultNumberEditor = ({ field, value, readOnly, locale, onValueChange, style }: FieldEditorProps) => {
    // The text being typed, or null when not editing.
    const [ draft, setDraft ] = useState<string | null>(null);
    // What the calculator opened with.
    const [ calculator, setCalculator ] = useState<string>();
    const touch = useMediaQuery(MEDIA.touch);
    const box = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const editing = draft !== null && !readOnly;
    const plain = typeof value === "number" ? plainNumber(value, locale) : "";
    const commit = () => {
        if(draft === null) return;
        const parsed = parseNumber(draft, locale);
        if(parsed !== undefined && parsed !== value) onValueChange?.(parsed);
        setDraft(null);
    };
    const text = <IInput ref={input} className="fieldEditor numberEditor" style={style} inputMode="decimal" readOnly={readOnly}
                         value={editing ? draft : formatValue(field, value, locale)}
                         // A result the calculator just put in stays.
                         onFocus={() => { if(!readOnly) setDraft((now) => now ?? plain); }}
                         onInputChange={setDraft}
                         onBlur={commit}
                         onKeyDown={(event) => { if(event.key === "Enter") commit(); }} />;
    if(readOnly || !onValueChange || touch) return text;

    const open = () => {
        const shown = draft ?? plain;
        setCalculator(shown === "0" ? "" : shown);
    };
    return (
        <div ref={box} className="numberEditor-box">
            {text}
            <LookupSearchButton glyph={GLYPH.calculator} title={t("Calculator")} aria-label={t("Calculator")}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => calculator === undefined ? open() : setCalculator(undefined)} />
            {calculator !== undefined &&
                <CalculatorPopup box={box} text={calculator} locale={locale} integral={field.displayType === DISPLAY_TYPE.integer}
                                 onResult={(result) => {
                                     setDraft(plainNumber(result, locale));
                                     setCalculator(undefined);
                                     input.current?.focus();
                                 }}
                                 onClose={() => {
                                     setCalculator(undefined);
                                     input.current?.focus();
                                 }} />}
        </div>
    );
}

const NumberEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultNumberEditor}
        props={props}
    />
}

NumberEditor.key = KEY;
NumberEditor.Default = DefaultNumberEditor;

export default NumberEditor;

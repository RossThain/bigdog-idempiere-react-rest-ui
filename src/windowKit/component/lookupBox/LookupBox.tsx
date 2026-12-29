import './lookupBox.css'
import {useState, type CSSProperties, type KeyboardEvent, type Ref} from "react";
import IInput from "../../../components/input/IInput";
import type {Glyph} from "../../../components/icon/glyphs";
import LookupSearchButton from "../lookupSearchButton/LookupSearchButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "lookupBox" as const;

export interface LookupBoxProps {
    ref?: Ref<HTMLDivElement>;
    // The value's text.
    text: string;
    // The field's name, for its button.
    label: string;
    // The button's icon; a magnifying glass when not given.
    glyph?: Glyph;
    placeholder?: string;
    style?: CSSProperties;
    // Its dialog is open.
    open?: boolean;
    onOpen: () => void;
    // Looks for typed text, on Enter or when the box is left; "" when it was emptied. Not given, the box
    // can't be typed in.
    onFind?: (text: string) => Promise<void>;
}

// A field whose value is chosen in a dialog of its own, as ZK's address, locator, account and attribute
// fields: its text, and a button inside the box's right end that opens the dialog.
const DefaultLookupBox = ({ ref, text, label, glyph, placeholder, style, open, onOpen, onFind }: LookupBoxProps) => {
    // What is being typed; null when showing the value.
    const [ typed, setTyped ] = useState<string | null>(null);
    const [ finding, setFinding ] = useState(false);
    const find = () => {
        if(!onFind || typed === null || finding) return;
        setFinding(true);
        onFind(typed.trim()).finally(() => {
            setFinding(false);
            setTyped(null);
        });
    };
    const onKeyDown = (event: KeyboardEvent) => {
        // With nothing typed there is nothing to find: Enter is left to what holds the field.
        if(typed === null) return;
        if(event.key === "Escape") setTyped(null);
        else if(event.key === "Enter") find();
        else return;
        event.preventDefault();
        event.stopPropagation();
    };
    return (
        <div ref={ref} className={KEY}>
            <IInput className="fieldEditor" style={style} placeholder={placeholder} readOnly={!onFind || finding}
                    value={typed ?? text} title={text || undefined} data-info-open={open || undefined}
                    onInputChange={setTyped} onKeyDown={onKeyDown} onBlur={find} />
            <LookupSearchButton glyph={glyph} title={label} aria-label={label} onClick={onOpen} />
        </div>
    );
}

const LookupBox = (props: LookupBoxProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLookupBox}
        props={props}
    />
}

LookupBox.key = KEY;
LookupBox.Default = DefaultLookupBox;

export default LookupBox;

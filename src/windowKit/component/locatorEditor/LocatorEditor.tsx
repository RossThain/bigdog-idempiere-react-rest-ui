import {useRef, useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import {GLYPH} from "../../../components/icon/glyphs";
import useLocators from "../../domain/useLocators";
import LocatorDialog from "../locatorDialog/LocatorDialog";
import LookupBox from "../lookupBox/LookupBox";
import LookupEditor from "../lookupEditor/LookupEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "locatorEditor" as const;

// A warehouse location, as ZK's WLocatorEditor: type the start of its search key, or open its dialog to
// choose or create one. Only the record's warehouse's are offered, and on a sales document only those for
// its product. What is typed is chosen when it is one locator's, else the dialog opens.
const DefaultLocatorEditor = (props: FieldEditorProps) => {
    const { field, value, readOnly, locale, onValueChange, resolve } = props;
    const editable = !readOnly && onValueChange !== undefined;
    const locators = useLocators(field, resolve, editable);
    const [ open, setOpen ] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    if(!editable || !locators.available) return <LookupEditor {...props} />;

    const find = async (text: string) => {
        if(text === "") return onValueChange(null);
        const found = await locators.search(text, 2).catch(() => []);
        if(found.length === 1) onValueChange({ id: found[0].id, identifier: found[0].name });
        else setOpen(true);
    };
    return <>
        <LookupBox ref={box} text={typeof value === "object" && value !== null ? value.identifier : ""} label={field.name} glyph={GLYPH.locator}
                   placeholder={field.placeholder} style={props.style} open={open} onOpen={() => setOpen(true)} onFind={find} />
        {open && <LocatorDialog over={box} title={field.name} value={value} warehouseId={locators.warehouseId} search={locators.search} locale={locale}
                                onChoose={(locator) => {
                                    setOpen(false);
                                    onValueChange(locator);
                                }}
                                onClose={() => setOpen(false)} />}
    </>;
}

const LocatorEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLocatorEditor}
        props={props}
    />
}

LocatorEditor.key = KEY;
LocatorEditor.Default = DefaultLocatorEditor;

export default LocatorEditor;

import {useRef, useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import {GLYPH} from "../../../components/icon/glyphs";
import LocationDialog from "../locationDialog/LocationDialog";
import LookupBox from "../lookupBox/LookupBox";
import LookupEditor from "../lookupEditor/LookupEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "locationEditor" as const;

// A business partner's address, C_BPartner_Location.C_Location_ID: ZK's WLocationDialog treats it apart.
const PARTNER_COLUMN = 2959;

// An address, as ZK's WLocationEditor: written out, with a button that opens it to edit. Clearing isn't
// offered, as there.
const DefaultLocationEditor = (props: FieldEditorProps) => {
    const { field, value, readOnly, onValueChange, onFieldChange, resolve } = props;
    const [ open, setOpen ] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    if(readOnly || !onValueChange) return <LookupEditor {...props} />;

    const current = typeof value === "object" ? value : null;
    return <>
        <LookupBox ref={box} text={current?.identifier ?? ""} label={field.name} glyph={GLYPH.location} placeholder={field.placeholder}
                   style={props.style} open={open} onOpen={() => setOpen(true)} />
        {open && <LocationDialog over={box} addressId={Number(current?.id ?? 0)}
                                 onSaved={(address, renames) => {
                                     setOpen(false);
                                     // The server names a partner's address after its city when its name is ".".
                                     if(renames && field.columnId === PARTNER_COLUMN && resolve?.("IsPreserveCustomName") !== "Y") onFieldChange?.("Name", ".");
                                     onValueChange(address);
                                 }}
                                 onClose={() => setOpen(false)} />}
    </>;
}

const LocationEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLocationEditor}
        props={props}
    />
}

LocationEditor.key = KEY;
LocationEditor.Default = DefaultLocationEditor;

export default LocationEditor;

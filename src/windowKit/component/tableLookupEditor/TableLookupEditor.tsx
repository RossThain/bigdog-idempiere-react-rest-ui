import {useEffect, useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import ISelector from "../../../components/selector/ISelector";
import type {LookupChoice} from "../../../rest/lookups";
import {useTableRefresh} from "../../domain/lookupRefresh";
import useLookup from "../../domain/useLookup";
import LookupEditor from "../lookupEditor/LookupEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "tableLookupEditor" as const;

// How many choices a table or table direct field offers, as ZK's combobox holds them all.
const MAX_CHOICES = 500;

const NONE: LookupChoice = { id: 0, name: "" };

// A table or table direct field: a dropdown of the table's active records that the field's
// validation rule allows for the record's current values, as ZK's combobox. The choices are read
// when the field is first entered, and again when the values the rule uses change
// or it is refreshed from its menu.
const DefaultTableLookupEditor = (props: FieldEditorProps) => {
    const { field, value, readOnly, mandatory, onValueChange, resolve } = props;
    const editable = !readOnly && onValueChange !== undefined;
    const lookup = useLookup(field, resolve, editable);
    const [ choices, setChoices ] = useState<{ key: string; list: LookupChoice[] }>();
    const [ wanted, setWanted ] = useState(false);
    const { search, contextKey } = lookup;
    const refreshed = useTableRefresh(field);

    useEffect(() => {
        if(!wanted || !lookup.source) return;
        let cancelled = false;
        search(undefined, MAX_CHOICES)
            .then((list) => { if(!cancelled) setChoices({ key: contextKey, list }); })
            .catch(() => undefined);
        return () => { cancelled = true; };
    }, [wanted, lookup.source, search, contextKey, refreshed]);

    if(!editable || lookup.source === null) return <LookupEditor {...props} />;

    const current: LookupChoice | undefined = typeof value === "object" && value !== null
        ? { id: Number(value.id), name: value.identifier } : undefined;
    const loaded = choices?.list ?? [];
    // The current record stays offered even when the rule or its being inactive would leave it out.
    const withCurrent = current && !loaded.some((choice) => choice.id === current.id) ? [current, ...loaded] : loaded;
    const options = mandatory ? withCurrent : [NONE, ...withCurrent];
    return <ISelector className="fieldEditor" style={props.style} options={options}
                      selectedIndex={options.findIndex((choice) => choice.id === (current?.id ?? 0))}
                      optionToString={(choice) => (choice as LookupChoice).name}
                      onFocus={() => setWanted(true)}
                      onSelect={(choice) => {
                          const chosen = choice as LookupChoice;
                          onValueChange(chosen.id === 0 ? null : { id: chosen.id, identifier: chosen.name });
                      }} />;
}

const TableLookupEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultTableLookupEditor}
        props={props}
    />
}

TableLookupEditor.key = KEY;
TableLookupEditor.Default = DefaultTableLookupEditor;

export default TableLookupEditor;

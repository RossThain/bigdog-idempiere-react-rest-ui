import type {FieldEditorProps} from "../../../registry/fieldEditors";
import ISelector from "../../../components/selector/ISelector";
import type {ListValue} from "../../../rest/references";
import useListValues from "../../domain/useListValues";
import LookupEditor from "../lookupEditor/LookupEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "listEditor" as const;

export interface ListEditorProps extends FieldEditorProps {
    // Values of the list the field doesn't offer.
    leaveOut?: string[];
}

const NONE: ListValue = { value: "", name: "" };

// A list field: chooses one of its reference's values. A field that may be empty offers an empty
// choice first.
const DefaultListEditor = (props: ListEditorProps) => {
    const { leaveOut, field, value, readOnly, mandatory, onValueChange } = props;
    const loaded = useListValues(readOnly ? undefined : field.referenceValueId);
    if(readOnly || !onValueChange) return <LookupEditor {...props} />;

    const current = typeof value === "object" && value !== null ? String(value.id) : "";
    const offered = leaveOut ? loaded.filter((option) => option.value === current || !leaveOut.includes(option.value)) : loaded;
    const options = mandatory ? offered : [NONE, ...offered];
    return <ISelector className="fieldEditor" style={props.style} options={options}
                      selectedIndex={options.findIndex((option) => option.value === current)}
                      optionToString={(option) => (option as ListValue).name}
                      onSelect={(option) => {
                          const chosen = option as ListValue;
                          onValueChange(chosen.value === "" ? null : { id: chosen.value, identifier: chosen.name });
                      }} />;
}

const ListEditor = (props: ListEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultListEditor}
        props={props}
    />
}

ListEditor.key = KEY;
ListEditor.Default = DefaultListEditor;

export default ListEditor;

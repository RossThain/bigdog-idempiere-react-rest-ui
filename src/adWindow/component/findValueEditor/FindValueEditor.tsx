import IInput from "../../../components/input/IInput";
import ISelector from "../../../components/selector/ISelector";
import type {FieldDefinition, Lookup, RecordValue} from "../../../rest/types";
import type {VariableResolver} from "../../../windowKit/domain/logicEvaluator";
import SearchLookupEditor from "../../../windowKit/component/searchLookupEditor/SearchLookupEditor";
import TableLookupEditor from "../../../windowKit/component/tableLookupEditor/TableLookupEditor";
import {DISPLAY_TYPE} from "../../../rest/types";
import useListValues from "../../../windowKit/domain/useListValues";
import {findKind} from "../../domain/findFilter";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "findValueEditor" as const;

export interface FindValueEditorProps {
    field: FieldDefinition;
    // What is typed or chosen: a list's or yes/no's value, a number or date as typed.
    value: string;
    // The record chosen in a lookup.
    choice?: Lookup;
    onChange: (value: string, choice?: Lookup) => void;
    // The window's context variables, for a lookup's validation rule.
    resolve?: VariableResolver;
    id?: string;
    "aria-label"?: string;
}

interface Choice {
    value: string;
    name: string;
}

const YES_NO: Choice[] = [{ value: "", name: "" }, { value: "Y", name: "Yes" }, { value: "N", name: "No" }];

// One value to find a field by, in both of the Find window's tabs: a box to type text, a number or a
// date in, a dropdown of yes and no or of a list's values, or the form's own editor for a lookup,
// never mandatory, as ZK's Find.
const DefaultFindValueEditor = ({ field, value, choice, onChange, resolve, id, "aria-label": label }: FindValueEditorProps) => {
    const kind = findKind(field);
    const listValues = useListValues(kind === "list" ? field.referenceValueId : undefined);

    const choose = (choices: Choice[]) =>
        <ISelector id={id} aria-label={label} options={choices}
                   selectedIndex={choices.findIndex((option) => option.value === value)}
                   optionToString={(option) => (option as Choice).name}
                   onSelect={(option) => onChange((option as Choice).value)} />;

    switch(kind) {
        case "yesNo": return choose(YES_NO);
        case "list": return choose([{ value: "", name: "" }, ...listValues]);
        case "lookup": {
            const props = {
                field, value: choice ?? null, readOnly: false, mandatory: false, resolve,
                onValueChange: (chosen: RecordValue) => typeof chosen === "object" && chosen !== null
                    ? onChange(String(chosen.id), chosen) : onChange(""),
            };
            // The form's editors for these lookups (`defaultFieldEditor`).
            return field.displayType === DISPLAY_TYPE.search ? <SearchLookupEditor {...props} /> : <TableLookupEditor {...props} />;
        }
        default:
            return <IInput id={id} aria-label={label} type={kind === "date" ? "date" : "text"}
                           inputMode={kind === "number" ? "decimal" : undefined} value={value}
                           onInputChange={(typed) => onChange(typed)} />;
    }
}

const FindValueEditor = (props: FindValueEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFindValueEditor}
        props={props}
    />
}

FindValueEditor.key = KEY;
FindValueEditor.Default = DefaultFindValueEditor;

export default FindValueEditor;

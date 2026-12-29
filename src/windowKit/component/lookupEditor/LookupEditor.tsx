import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IInput from "../../../components/input/IInput";
import {formatValue} from "../../domain/fieldValue";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "lookupEditor" as const;

// A table, search, location or other lookup: shows the record's identifier. Always read-only for
// now: choosing a record comes with lookups with search.
const DefaultLookupEditor = ({ field, value, locale, style }: FieldEditorProps) =>
    <IInput className="fieldEditor" style={style} value={formatValue(field, value, locale)} readOnly
            title={typeof value === "object" && value !== null ? `${field.columnName} = ${value.id}` : undefined} />;

const LookupEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLookupEditor}
        props={props}
    />
}

LookupEditor.key = KEY;
LookupEditor.Default = DefaultLookupEditor;

export default LookupEditor;

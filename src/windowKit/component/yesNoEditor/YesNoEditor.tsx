import './yesNoEditor.css'
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "yesNoEditor" as const;

// A check box carrying the field's name, as ZK draws a yes/no field (it has no separate label).
const DefaultYesNoEditor = ({ field, value, readOnly, onValueChange, style }: FieldEditorProps) =>
    <label className="yesNoEditor" style={style} title={field.description}>
        <ICheckBox isChecked={value === true} disabled={readOnly}
                   onCheckChanged={(checked) => onValueChange?.(checked)} />
        <span>{field.name}</span>
    </label>;

const YesNoEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultYesNoEditor}
        props={props}
    />
}

YesNoEditor.key = KEY;
YesNoEditor.Default = DefaultYesNoEditor;

export default YesNoEditor;

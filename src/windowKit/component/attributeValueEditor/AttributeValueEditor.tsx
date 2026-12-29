import './attributeValueEditor.css'
import {useMemo} from "react";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import ISelector from "../../../components/selector/ISelector";
import type {Attribute} from "../../../rest/attributeSets";
import type {RecordValue} from "../../../rest/types";
import {attributeField} from "../../domain/attributes";
import {isEmptyValue} from "../../domain/fieldValue";
import FieldEditor from "../fieldEditor/FieldEditor";
import FormCell from "../formCell/FormCell";
import FormLabel from "../formLabel/FormLabel";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "attributeValueEditor" as const;

export interface AttributeValueEditorProps {
    attribute: Attribute;
    value: RecordValue;
    readOnly: boolean;
    locale?: string;
    // The context a reference's validation rule reads.
    resolve?: (name: string) => string | undefined;
    onValueChange: (value: RecordValue) => void;
}

type Choice = Attribute["choices"][number];

const NONE: Choice = { id: 0, name: "" };

// An attribute's label and its editor, by its value type: a list chooses one of its values, several
// tick them, and the others are edited as a field of that type is.
const DefaultAttributeValueEditor = ({ attribute, value, readOnly, locale, resolve, onValueChange }: AttributeValueEditorProps) => {
    // Kept: a lookup reads its choices again for another field.
    const field = useMemo(() => attributeField(attribute), [attribute]);
    const editor = () => {
        if(attribute.type === "L") {
            const options = attribute.mandatory ? attribute.choices : [NONE, ...attribute.choices];
            const chosen = typeof value === "object" && value !== null ? value.id : 0;
            return <ISelector className="fieldEditor" aria-label={attribute.name} options={options} disabled={readOnly}
                              selectedIndex={options.findIndex((option) => option.id === chosen)}
                              optionToString={(option) => (option as Choice).name}
                              onSelect={(option) => {
                                  const { id, name } = option as Choice;
                                  onValueChange(id === 0 ? null : { id, identifier: name });
                              }} />;
        }
        if(attribute.type === "C") {
            const ids = value ? String(value).split(",").map(Number) : [];
            return <div role="group" aria-label={attribute.name} className={KEY + "-choices"}>
                {attribute.choices.map((choice) => <label key={choice.id} className={KEY + "-choice"}>
                    <ICheckBox isChecked={ids.includes(choice.id)} disabled={readOnly}
                               onCheckChanged={(checked) => onValueChange((checked ? [...ids, choice.id]
                                   : ids.filter((id) => id !== choice.id)).join(",") || null)} />
                    {choice.name}
                </label>)}
            </div>;
        }
        return <FieldEditor windowId={0} field={field} value={value} readOnly={readOnly} mandatory={attribute.mandatory}
                            locale={locale} resolve={resolve} onValueChange={onValueChange} />;
    };
    return <>
        <FormLabel field={field} mandatory={attribute.mandatory} />
        <FormCell missing={!readOnly && attribute.mandatory && isEmptyValue(field, value)}>{editor()}</FormCell>
    </>;
}

const AttributeValueEditor = (props: AttributeValueEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAttributeValueEditor}
        props={props}
    />
}

AttributeValueEditor.key = KEY;
AttributeValueEditor.Default = DefaultAttributeValueEditor;

export default AttributeValueEditor;

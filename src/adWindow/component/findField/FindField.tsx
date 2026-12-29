import type {FieldDefinition} from "../../../rest/types";
import type {VariableResolver} from "../../../windowKit/domain/logicEvaluator";
import {findKind, type FindValue} from "../../domain/findFilter";
import FindValueEditor from "../findValueEditor/FindValueEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "findField" as const;

export interface FindFieldProps {
    field: FieldDefinition;
    value: FindValue;
    onChange: (value: FindValue) => void;
    // The window's context variables, for a lookup's validation rule.
    resolve?: VariableResolver;
}

// One row of the Find panel: the field's label, then what to find. Numbers and dates take an
// optional end of a range, as ZK's "to" box.
const DefaultFindField = ({ field, value, onChange, resolve }: FindFieldProps) => {
    const kind = findKind(field);
    const id = `find-${field.columnName}`;
    const ranged = kind === "number" || kind === "date";

    return (
        <div className="findField">
            <label htmlFor={id}>{field.name}</label>
            {ranged
                ? <span className="findField-range">
                    <FindValueEditor id={id} field={field} value={value.from}
                                     onChange={(from) => onChange({ ...value, from })} />
                    <span>{t("to")}</span>
                    <FindValueEditor field={field} value={value.to ?? ""} aria-label={t("{0} to", field.name)}
                                     onChange={(to) => onChange({ ...value, to })} />
                </span>
                : <FindValueEditor id={id} field={field} value={value.from} choice={value.choice} resolve={resolve}
                                   onChange={(from, choice) => onChange({ from, choice })} />}
        </div>
    );
}

const FindField = (props: FindFieldProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFindField}
        props={props}
    />
}

FindField.key = KEY;
FindField.Default = DefaultFindField;

export default FindField;

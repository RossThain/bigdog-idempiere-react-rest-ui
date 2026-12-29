import './parameterForm.css'
import type {ComponentProps} from "react";
import type {ProcessParameter, RecordValue} from "../../../rest/types";
import type {FieldState} from "../../../windowKit/domain/fieldLogic";
import type {RecordValues} from "../../../windowKit/domain/fieldValue";
import IGroupBox from "../../../components/groupBox/IGroupBox";
import ParameterRow from "../parameterRow/ParameterRow";
import {useZoomableColumns} from "../../../windowKit/domain/useZoom";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "parameterForm" as const;

export interface ParameterFormProps extends ComponentProps<"div"> {
    // The process, and the window it was opened in, for a parameter's Value Preference.
    processId?: number;
    windowId?: number;
    parameters: ProcessParameter[];
    values: RecordValues;
    states: Record<string, FieldState>;
    readOnly: boolean;
    locale?: string;
    resolve?: (name: string) => string | undefined;
    missing?: string[];
    onValueChange?: (name: string, value: RecordValue) => void;
}

// A process's parameters, one to a row in their order, under their field groups. A parameter
// hidden by its display logic isn't shown.
const DefaultParameterForm = ({ className, processId, windowId, parameters, values, states, readOnly, locale, resolve, missing,
                                  onValueChange, ...rest }: ParameterFormProps) => {
    const zoomable = useZoomableColumns(parameters);
    const shown = parameters.filter((parameter) => states[parameter.columnName]?.displayed ?? true);
    const sections: { group?: string; parameters: ProcessParameter[] }[] = [];
    for(const parameter of shown) {
        const last = sections[sections.length - 1];
        if(last && last.group === parameter.fieldGroup) last.parameters.push(parameter);
        else sections.push({ group: parameter.fieldGroup, parameters: [parameter] });
    }
    return (
        <div {...rest} className={"parameterForm" + (className ? " " + className : "")}>
            {sections.map((section, index) => {
                const rows = section.parameters.map((parameter) =>
                    <ParameterRow key={parameter.id} processId={processId} windowId={windowId} zooms={zoomable.has(parameter.columnName)} parameter={parameter} values={values}
                                  state={states[parameter.columnName]} readOnly={readOnly} locale={locale}
                                  resolve={resolve} missing={missing} onValueChange={onValueChange} />);
                return section.group
                    ? <IGroupBox key={index} title={section.group} collapsible>{rows}</IGroupBox>
                    : <div key={index}>{rows}</div>;
            })}
        </div>
    )
}

const ParameterForm = (props: ParameterFormProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultParameterForm}
        props={props}
    />
}

ParameterForm.key = KEY;
ParameterForm.Default = DefaultParameterForm;

export default ParameterForm;

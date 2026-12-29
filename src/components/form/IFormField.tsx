import './iForm.css'
import type {ComponentProps, ReactNode} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iFormField" as const;

// One row of an IFormGrid: a label and the control it names. The row is a <label>, so clicking the
// label focuses the control without ids.
export interface IFormFieldProps extends ComponentProps<"label"> {
    label: ReactNode;
}

const DefaultIFormField = ({ className, label, children, ...rest }: IFormFieldProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <label {...rest} className={appliedClass}>
            <span className="iFormField-label">{label}</span>
            <span className="iFormField-control">{children}</span>
        </label>
    )
}

const IFormField = (props: IFormFieldProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIFormField}
        props={props}
    />
}

IFormField.key = KEY;
IFormField.Default = DefaultIFormField;

export default IFormField;

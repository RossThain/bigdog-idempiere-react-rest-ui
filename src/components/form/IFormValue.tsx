import './iForm.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iFormValue" as const;

// A value in an IFormField that can't be changed, in place of a control.
export interface IFormValueProps extends ComponentProps<"span"> {}

const DefaultIFormValue = ({ className, children, ...rest }: IFormValueProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <span {...rest} className={appliedClass}>
            {children}
        </span>
    )
}

const IFormValue = (props: IFormValueProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIFormValue}
        props={props}
    />
}

IFormValue.key = KEY;
IFormValue.Default = DefaultIFormValue;

export default IFormValue;

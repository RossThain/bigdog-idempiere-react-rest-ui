import './iErrorMessage.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iErrorMessage" as const;

// An error shown to the user. Keeps its height when empty, so the layout doesn't jump.
export interface IErrorMessageProps extends ComponentProps<"p"> {}

const DefaultIErrorMessage = ({ className, children, ...rest }: IErrorMessageProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <p {...rest} className={appliedClass}>
            {children}
        </p>
    )
}

const IErrorMessage = (props: IErrorMessageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIErrorMessage}
        props={props}
    />
}

IErrorMessage.key = KEY;
IErrorMessage.Default = DefaultIErrorMessage;

export default IErrorMessage;

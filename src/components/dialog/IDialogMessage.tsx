import './iDialog.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iDialogMessage" as const;

export interface IDialogMessageProps extends ComponentProps<"p"> {}

const DefaultIDialogMessage = ({ className, children, ...rest }: IDialogMessageProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <p {...rest} className={appliedClass}>
            {children}
        </p>
    )
}

const IDialogMessage = (props: IDialogMessageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogMessage}
        props={props}
    />
}

IDialogMessage.key = KEY;
IDialogMessage.Default = DefaultIDialogMessage;

export default IDialogMessage;

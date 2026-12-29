import './iDialog.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iDialogButtonContainer" as const;

export interface IDialogButtonContainerProps extends ComponentProps<"div"> {}

const DefaultIDialogButtonContainer = ({ className, children, ...rest }: IDialogButtonContainerProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const IDialogButtonContainer = (props: IDialogButtonContainerProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogButtonContainer}
        props={props}
    />
}

IDialogButtonContainer.key = KEY;
IDialogButtonContainer.Default = DefaultIDialogButtonContainer;

export default IDialogButtonContainer;

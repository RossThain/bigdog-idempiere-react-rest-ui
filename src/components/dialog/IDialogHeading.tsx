import './iDialog.css'
import type {ComponentProps, ReactNode} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iDialogHeading" as const;

export interface IDialogHeadingProps extends ComponentProps<"div"> {
    // Buttons on the right of the title, as ZK's window header icons (maximise, close).
    tools?: ReactNode;
}

// A dialog's title bar, as ZK's window header: the title on the left, any tools on the right.
const DefaultIDialogHeading = ({ className, children, tools, ...rest }: IDialogHeadingProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            <span className={KEY + "-title"}>{children}</span>
            {tools && <span className={KEY + "-tools"}>{tools}</span>}
        </div>
    )
}

const IDialogHeading = (props: IDialogHeadingProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogHeading}
        props={props}
    />
}

IDialogHeading.key = KEY;
IDialogHeading.Default = DefaultIDialogHeading;

export default IDialogHeading;

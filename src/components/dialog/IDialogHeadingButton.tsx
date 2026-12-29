import './iDialog.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iDialogHeadingButton" as const;

// A button in a dialog's title bar holding an icon, as ZK's window header icons (z-window-icon),
// named by its `title` (also its tooltip).
export interface IDialogHeadingButtonProps extends ComponentProps<"button"> {}

const DefaultIDialogHeadingButton = ({ className, type = "button", title, children, ...rest }: IDialogHeadingButtonProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <button {...rest} type={type} title={title} aria-label={title} className={appliedClass}>
            {children}
        </button>
    )
}

const IDialogHeadingButton = (props: IDialogHeadingButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogHeadingButton}
        props={props}
    />
}

IDialogHeadingButton.key = KEY;
IDialogHeadingButton.Default = DefaultIDialogHeadingButton;

export default IDialogHeadingButton;

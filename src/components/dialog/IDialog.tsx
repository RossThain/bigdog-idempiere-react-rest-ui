import './iDialog.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iDialog" as const;

export interface IDialogProps extends ComponentProps<"div"> {
    // Takes the whole of a phone's screen: for one that holds a grid, or as much as fits.
    fillsPhone?: boolean;
    // Fills the browser.
    maximized?: boolean;
}

const DefaultIDialog = ({ className, fillsPhone, maximized, children, ...rest }: IDialogProps) => {
    const appliedClass = KEY + (fillsPhone ? " fillsPhone" : "") + (maximized ? " maximized" : "") + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const IDialog = (props: IDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialog}
        props={props}
    />
}

IDialog.key = KEY;
IDialog.Default = DefaultIDialog;

export default IDialog;

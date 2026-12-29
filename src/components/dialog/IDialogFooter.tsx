import './iDialog.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iDialogFooter" as const;

export interface IDialogFooterProps extends ComponentProps<"div"> {}

// A dialog's action line along its bottom, as ZK's `dialog-footer`: the header's background, its
// buttons on the right.
const DefaultIDialogFooter = ({ className, children, ...rest }: IDialogFooterProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const IDialogFooter = (props: IDialogFooterProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogFooter}
        props={props}
    />
}

IDialogFooter.key = KEY;
IDialogFooter.Default = DefaultIDialogFooter;

export default IDialogFooter;

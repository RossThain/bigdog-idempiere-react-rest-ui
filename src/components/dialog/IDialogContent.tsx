import './iDialog.css'
import type {ComponentProps, ReactNode} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iDialogContent" as const;

export interface IDialogContentProps extends ComponentProps<"div"> {
    // Shown in a column on the left, as ZK's message box shows its question, warning or error icon.
    icon?: ReactNode;
}

// A dialog's content, between its heading and footer, as ZK's `dialog-content`: an optional icon on
// the left, the content beside it.
const DefaultIDialogContent = ({ className, icon, children, ...rest }: IDialogContentProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {icon && <div className={KEY + "-icon"}>{icon}</div>}
            <div className={KEY + "-body"}>{children}</div>
        </div>
    )
}

const IDialogContent = (props: IDialogContentProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogContent}
        props={props}
    />
}

IDialogContent.key = KEY;
IDialogContent.Default = DefaultIDialogContent;

export default IDialogContent;

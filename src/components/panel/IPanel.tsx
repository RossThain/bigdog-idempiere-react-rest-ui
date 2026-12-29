import './iPanel.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iPanel" as const;

// A white card on the page background, like the ZK login box.
export interface IPanelProps extends ComponentProps<"div"> {}

const DefaultIPanel = ({ className, children, ...rest }: IPanelProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const IPanel = (props: IPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIPanel}
        props={props}
    />
}

IPanel.key = KEY;
IPanel.Default = DefaultIPanel;

export default IPanel;

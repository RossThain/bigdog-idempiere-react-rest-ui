import './iPanel.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iPanelButtons" as const;

// The row of buttons at the bottom right of an IPanel, in reading order (OK first).
export interface IPanelButtonsProps extends ComponentProps<"div"> {}

const DefaultIPanelButtons = ({ className, children, ...rest }: IPanelButtonsProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const IPanelButtons = (props: IPanelButtonsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIPanelButtons}
        props={props}
    />
}

IPanelButtons.key = KEY;
IPanelButtons.Default = DefaultIPanelButtons;

export default IPanelButtons;

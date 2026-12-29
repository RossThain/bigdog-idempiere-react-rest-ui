import './iTab.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTabPanel" as const;

// What one tab shows. Keep every open tab's panel mounted and hide the others with `hidden`,
// so a tab keeps its state while another is shown.
export interface ITabPanelProps extends ComponentProps<"div"> {}

const DefaultITabPanel = ({ className, children, ...rest }: ITabPanelProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div role="tabpanel" {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const ITabPanel = (props: ITabPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITabPanel}
        props={props}
    />
}

ITabPanel.key = KEY;
ITabPanel.Default = DefaultITabPanel;

export default ITabPanel;

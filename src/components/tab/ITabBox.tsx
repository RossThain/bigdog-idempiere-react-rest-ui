import './iTab.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTabBox" as const;

// Tabs inside a dialog, as ZK's Tabbox: an outline round the ITabList and its ITabPanels, with a line
// between them.
export interface ITabBoxProps extends ComponentProps<"div"> {}

const DefaultITabBox = ({ className, children, ...rest }: ITabBoxProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const ITabBox = (props: ITabBoxProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITabBox}
        props={props}
    />
}

ITabBox.key = KEY;
ITabBox.Default = DefaultITabBox;

export default ITabBox;

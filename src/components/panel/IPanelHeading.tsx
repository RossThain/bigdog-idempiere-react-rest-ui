import './iPanel.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iPanelHeading" as const;

// The title at the top left of an IPanel.
export interface IPanelHeadingProps extends ComponentProps<"h1"> {}

const DefaultIPanelHeading = ({ className, children, ...rest }: IPanelHeadingProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <h1 {...rest} className={appliedClass}>
            {children}
        </h1>
    )
}

const IPanelHeading = (props: IPanelHeadingProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIPanelHeading}
        props={props}
    />
}

IPanelHeading.key = KEY;
IPanelHeading.Default = DefaultIPanelHeading;

export default IPanelHeading;

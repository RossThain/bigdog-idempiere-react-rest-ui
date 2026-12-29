import './iTab.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTabList" as const;

// The strip of tabs above the tab panels. Holds ITab.
export interface ITabListProps extends ComponentProps<"div"> {}

const DefaultITabList = ({ className, children, ...rest }: ITabListProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div role="tablist" {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const ITabList = (props: ITabListProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITabList}
        props={props}
    />
}

ITabList.key = KEY;
ITabList.Default = DefaultITabList;

export default ITabList;

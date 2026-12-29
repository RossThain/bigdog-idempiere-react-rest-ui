import './iSelector.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iSelectorList" as const;

// The popup list under an ISelector, holding its ISelectorOptions.
export interface ISelectorListProps extends ComponentProps<"ul"> {}

const DefaultISelectorList = ({ className, children, ...rest }: ISelectorListProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <ul role="listbox" {...rest} className={appliedClass}>
            {children}
        </ul>
    )
}

const ISelectorList = (props: ISelectorListProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultISelectorList}
        props={props}
    />
}

ISelectorList.key = KEY;
ISelectorList.Default = DefaultISelectorList;

export default ISelectorList;

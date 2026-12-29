import './iTree.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTree" as const;

// A tree's top level. Holds ITreeItem.
export interface ITreeProps extends ComponentProps<"ul"> {}

const DefaultITree = ({ className, children, ...rest }: ITreeProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <ul role="tree" {...rest} className={appliedClass}>
            {children}
        </ul>
    )
}

const ITree = (props: ITreeProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITree}
        props={props}
    />
}

ITree.key = KEY;
ITree.Default = DefaultITree;

export default ITree;

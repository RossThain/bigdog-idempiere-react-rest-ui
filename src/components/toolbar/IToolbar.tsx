import './iToolbar.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iToolbar" as const;

// A row of IToolbarButtons, as ZK's window toolbar.
export interface IToolbarProps extends ComponentProps<"div"> {}

const DefaultIToolbar = ({ className, children, ...rest }: IToolbarProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div role="toolbar" {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const IToolbar = (props: IToolbarProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIToolbar}
        props={props}
    />
}

IToolbar.key = KEY;
IToolbar.Default = DefaultIToolbar;

export default IToolbar;

import './iGroupBox.css'
import {useState, type ComponentProps, type ReactNode} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";

const KEY = "iGroupBox" as const;

// A titled group of content, as ZK's field groups. With `collapsible`, the title opens and closes
// it; `defaultCollapsed` starts it closed.
export interface IGroupBoxProps extends Omit<ComponentProps<"section">, "title"> {
    title: ReactNode;
    collapsible?: boolean;
    defaultCollapsed?: boolean;
}

const DefaultIGroupBox = ({ className, title, collapsible, defaultCollapsed = false, children, ...rest }: IGroupBoxProps) => {
    const [ collapsed, setCollapsed ] = useState(collapsible ? defaultCollapsed : false);
    const appliedClass = KEY + (collapsed ? " collapsed" : "") + (className ? " " + className : "");
    return (
        <section {...rest} className={appliedClass}>
            {collapsible
                ? <button type="button" className="iGroupBox-title" aria-expanded={!collapsed}
                          onClick={() => setCollapsed(!collapsed)}>
                    <IIcon className="iGroupBox-icon" glyph={collapsed ? GLYPH.caretRight : GLYPH.caretDown} />
                    {title}
                </button>
                : <div className="iGroupBox-title">{title}</div>}
            {!collapsed && <div className="iGroupBox-content">{children}</div>}
        </section>
    )
}

const IGroupBox = (props: IGroupBoxProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIGroupBox}
        props={props}
    />
}

IGroupBox.key = KEY;
IGroupBox.Default = DefaultIGroupBox;

export default IGroupBox;

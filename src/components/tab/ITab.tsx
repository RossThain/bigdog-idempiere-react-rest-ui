import './iTab.css'
import {useEffect, useRef, type ComponentProps, type ReactNode} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";
import {t} from "../../registry/translate";

const KEY = "iTab" as const;

// One tab: its label selects it, and a close button shows when `onTabClose` is given. An icon
// shows before the label when given.
export interface ITabProps extends ComponentProps<"div"> {
    icon?: ReactNode;
    selected?: boolean;
    onTabSelect?: () => void;
    onTabClose?: () => void;
}

const DefaultITab = ({ className, icon, selected, onTabSelect, onTabClose, children, ...rest }: ITabProps) => {
    const appliedClass = KEY + (selected ? " selected" : "") + (onTabClose ? " closable" : "") + (className ? " " + className : "");
    // The tab shown is kept in sight when there are more than fit, and when its title grows.
    const tab = useRef<HTMLDivElement>(null);
    useEffect(() => { if(selected) tab.current?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [selected, children]);
    return (
        <div {...rest} ref={tab} className={appliedClass}>
            <button type="button" role="tab" aria-selected={!!selected} className="iTab-label" onClick={onTabSelect}>
                {icon && <span className="iTab-icon">{icon}</span>}
                {children}
            </button>
            {onTabClose && <button type="button" aria-label={t("Close")} className="iTab-close" onClick={onTabClose}><IIcon glyph={GLYPH.times} /></button>}
        </div>
    )
}

const ITab = (props: ITabProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITab}
        props={props}
    />
}

ITab.key = KEY;
ITab.Default = DefaultITab;

export default ITab;

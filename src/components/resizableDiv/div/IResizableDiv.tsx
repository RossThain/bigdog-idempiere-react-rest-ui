import './iResizableDiv.css'
import {useRef, useState, type ComponentProps} from "react";
import IResizableDivButton, {type IResizableDirection} from "../button/IResizableDivButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import IIcon from "../../icon/IIcon";
import {GLYPH} from "../../icon/glyphs";
import {t} from "../../../registry/translate";

const KEY = "iResizableDiv" as const;

const DIRECTION_LIST: string[] = Object.values(IResizableDivButton.direction);

// The open button on the collapsed bar points the way the panel opens, as ZK's collapsed region does.
const OPEN_GLYPH = {
    north: GLYPH.angleDoubleDown,
    east: GLYPH.angleDoubleLeft,
    south: GLYPH.angleDoubleUp,
    west: GLYPH.angleDoubleRight,
} as const;

export interface IResizableDivProps extends ComponentProps<"div"> {
    direction: IResizableDirection;
}

// A panel with a handle on one side to resize it. The button in the middle of the handle collapses
// it to a thin bar, whose button at the start opens it again. The content stays mounted while
// collapsed, so it keeps its state.
const DefaultIResizableDiv = ({ children, className, direction, ...rest }: IResizableDivProps) => {

    const containerRef = useRef<HTMLDivElement>(null);
    const [collapsed, setCollapsed] = useState(false);

    if(!direction || !DIRECTION_LIST.includes(direction)) {
        throw new Error("Direction must be set")
    }

    return (
        <div className={KEY + " " + direction + (collapsed ? " collapsed" : "")}>
            <div {...rest} className={KEY + "-content" + (className ? " " + className : "")} ref={containerRef}>
                {children}
            </div>
            {collapsed
                ? <div className={KEY + "-collapsedBar"}>
                    <button type="button" className={KEY + "-open"} aria-label={t("Expand")}
                        onClick={() => setCollapsed(false)}>
                        <IIcon glyph={OPEN_GLYPH[direction]}/>
                    </button>
                </div>
                : <IResizableDivButton containerRef={containerRef} direction={direction}
                    onCollapse={() => setCollapsed(true)}/>}
        </div>
    )
}

const IResizableDiv = (props: IResizableDivProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIResizableDiv}
        props={props}
    />
}

IResizableDiv.key = KEY;
IResizableDiv.Default = DefaultIResizableDiv;
IResizableDiv.direction = IResizableDivButton.direction;

export default IResizableDiv;

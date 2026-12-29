import './iResizableDivButton.css'
import type {ComponentProps, PointerEvent as ReactPointerEvent, RefObject} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import IIcon from "../../icon/IIcon";
import {GLYPH} from "../../icon/glyphs";
import {t} from "../../../registry/translate";

const KEY = "iResizableDivButton" as const;

const DIRECTION = {
    north: "north",
    east: "east",
    south: "south",
    west: "west",
} as const;

export type IResizableDirection = typeof DIRECTION[keyof typeof DIRECTION];

// The caret on the collapse button points the way the panel closes, as ZK's splitter button does.
const COLLAPSE_GLYPH = {
    north: GLYPH.caretUp,
    east: GLYPH.caretRight,
    south: GLYPH.caretDown,
    west: GLYPH.caretLeft,
} as const;

export interface IResizableDivButtonProps extends ComponentProps<"div"> {
    containerRef: RefObject<HTMLElement | null>;
    direction: IResizableDirection;
    // Given, a button in the middle of the handle collapses the panel.
    onCollapse?: () => void;
}

const DefaultIResizableDivButton = ({ className, containerRef, direction, onCollapse, onPointerDown, ...rest }: IResizableDivButtonProps) => {

    const appliedClass = KEY + (className ? " " + className : "");

    const onPointerMove = (e: PointerEvent) => {
        const el = containerRef.current;
        if (!el) return;

        const rect = el.getBoundingClientRect();

        if (direction === DIRECTION.west) {
            const newWidth = Math.max(e.clientX - rect.left);
            el.style.width = `${newWidth}px`;
        } else if (direction === DIRECTION.east) {
            const right = rect.right;
            const newWidth = Math.max(right - e.clientX);
            el.style.width = `${newWidth}px`;
        } else if (direction === DIRECTION.south) {
            const newHeight = rect.bottom - e.clientY;
            el.style.height = `${newHeight}px`;
        } else if (direction === DIRECTION.north) {
            const newHeight = e.clientY - rect.top;
            el.style.height = `${newHeight}px`;
        }
    };

    const onPointerUp = () => {
        document.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("pointerup", onPointerUp);
        document.removeEventListener("pointercancel", onPointerUp);
    };

    const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        if(onPointerDown) onPointerDown(e);
        document.addEventListener("pointermove", onPointerMove);
        document.addEventListener("pointerup", onPointerUp);
        document.addEventListener("pointercancel", onPointerUp);
    };

    const dots = direction === DIRECTION.west || direction === DIRECTION.east ? GLYPH.ellipsisV : GLYPH.ellipsisH;

    return (
        <div {...rest}
            className={appliedClass}
            onPointerDown={handlePointerDown}
        >
            {onCollapse && <span className="iResizableDivButton-grip">
                <IIcon glyph={dots} className="iResizableDivButton-dots"/>
                <button type="button" className="iResizableDivButton-collapse" aria-label={t("Collapse")}
                    onPointerDown={(e) => e.stopPropagation()} onClick={onCollapse}>
                    <IIcon glyph={COLLAPSE_GLYPH[direction]}/>
                </button>
                <IIcon glyph={dots} className="iResizableDivButton-dots"/>
            </span>}
        </div>
    )
}

const IResizableDivButton = (props: IResizableDivButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIResizableDivButton}
        props={props}
    />
}

IResizableDivButton.key = KEY;
IResizableDivButton.Default = DefaultIResizableDivButton;
IResizableDivButton.direction = DIRECTION;

export default IResizableDivButton;

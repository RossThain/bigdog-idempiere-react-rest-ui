import './iContextMenu.css'
import {useEffect, useLayoutEffect, useRef, type ComponentProps, type KeyboardEvent, type ReactNode} from "react";
import {createPortal} from "react-dom";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iContextMenu" as const;

export interface IContextMenuItem {
    key: string;
    label: string;
    icon?: ReactNode;
    // None: shown disabled.
    onClick?: () => void;
}

// Where it opens, in the browser's window: a mouse event's clientX and clientY.
export interface IContextMenuPoint {
    x: number;
    y: number;
}

export interface IContextMenuProps extends Omit<ComponentProps<"ul">, "children"> {
    at: IContextMenuPoint;
    items: IContextMenuItem[];
    // An item was chosen, given before it does what it does, or it was left: Escape, a press outside, a scroll.
    onClose: (chosen?: IContextMenuItem) => void;
}

// A right-click menu, as ZK's: shown where the mouse is while it is rendered, moved as far as it takes to
// fit. The arrow keys and Enter work in it.
const DefaultIContextMenu = ({ className, at, items, onClose, ...rest }: IContextMenuProps) => {
    const menu = useRef<HTMLUListElement>(null);
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    useLayoutEffect(() => {
        const shown = menu.current;
        if(!shown) return;
        const { clientWidth, clientHeight } = document.documentElement;
        shown.style.left = `${Math.max(0, Math.min(at.x, clientWidth - shown.offsetWidth))}px`;
        shown.style.top = `${Math.max(0, Math.min(at.y, clientHeight - shown.offsetHeight))}px`;
    }, [at, items]);
    useEffect(() => {
        const before = document.activeElement;
        const shown = menu.current;
        shown?.focus({ preventScroll: true });
        const leave = (event: Event) => { if(!shown?.contains(event.target as Node)) close.current(); };
        const away = () => close.current();
        document.addEventListener("pointerdown", leave, true);
        document.addEventListener("scroll", leave, true);
        window.addEventListener("resize", away);
        window.addEventListener("blur", away);
        return () => {
            document.removeEventListener("pointerdown", leave, true);
            document.removeEventListener("scroll", leave, true);
            window.removeEventListener("resize", away);
            window.removeEventListener("blur", away);
            // The focus goes back to where it was, unless it went somewhere else.
            if(before instanceof HTMLElement && (document.activeElement === document.body || shown?.contains(document.activeElement)))
                before.focus({ preventScroll: true });
        };
    }, []);
    const onKeyDown = (event: KeyboardEvent) => {
        // What it opened over has keys of its own.
        event.stopPropagation();
        if(event.key === "Escape" || event.key === "Tab") {
            event.preventDefault();
            return onClose();
        }
        if(event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const buttons = [...menu.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []];
        const from = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "ArrowDown" ? from + 1 : from < 0 ? -1 : from - 1;
        buttons.at(next % buttons.length)?.focus();
    };
    return createPortal(
        <ul role="menu" {...rest} ref={menu} tabIndex={-1} className={KEY + (className ? " " + className : "")} onKeyDown={onKeyDown}
            onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
            onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
            }}>
            {items.map((item) =>
                <li key={item.key} role="none">
                    <button type="button" role="menuitem" className={KEY + "-item"} disabled={!item.onClick}
                            onClick={() => {
                                onClose(item);
                                item.onClick?.();
                            }}>
                        <span className={KEY + "-icon"}>{item.icon}</span>
                        {item.label}
                    </button>
                </li>)}
        </ul>, document.body);
}

const IContextMenu = (props: IContextMenuProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIContextMenu}
        props={props}
    />
}

IContextMenu.key = KEY;
IContextMenu.Default = DefaultIContextMenu;

export default IContextMenu;

import './iToolbar.css'
import {useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode} from "react";
import {createPortal} from "react-dom";
import IToolbarButton from "./IToolbarButton";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iToolbarMenu" as const;

export interface IToolbarMenuItem {
    key: string;
    label: string;
    title?: string;
    icon?: ReactNode;
    // None, and no submenu: shown disabled.
    onClick?: () => void;
    // Read when clicked, then shown in the menu's place, as ZK opens a toolbar button's own popup
    // inside the More popup (Requests, Archive).
    submenu?: () => Promise<IToolbarMenuItem[]>;
}

// A toolbar button that opens a list of items under it, as ZK's toolbar popups. `title` names the
// button, `icon` is drawn on it. `align` "end" lines the list up with the button's right edge (ZK's
// "after_end"), else its left edge ("after_start"). `loadItems` reads the items each time it opens,
// as ZK's Zoom Across works out its targets; else it is disabled when there are no items.
// The least room between the menu and the bottom of the screen, in px.
const SCREEN_GAP = 12;

export interface IToolbarMenuProps extends Omit<ComponentProps<"span">, "title"> {
    title: string;
    icon: ReactNode;
    items?: IToolbarMenuItem[];
    loadItems?: () => Promise<IToolbarMenuItem[]>;
    align?: "start" | "end";
}

const DefaultIToolbarMenu = ({ className, title, icon, items = [], loadItems, align = "start", ...rest }: IToolbarMenuProps) => {
    const [ place, setPlace ] = useState<CSSProperties>();
    // A submenu shown in the items' place, until the menu closes.
    const [ shown, setShown ] = useState<IToolbarMenuItem[]>();
    const anchor = useRef<HTMLSpanElement>(null);
    const menu = useRef<HTMLUListElement>(null);
    const open = place !== undefined;
    useEffect(() => {
        if(!open) return;
        const close = (event: Event) => {
            const target = event.target as Node;
            if(menu.current?.contains(target) || anchor.current?.contains(target)) return;
            setPlace(undefined);
        };
        const onKey = (event: KeyboardEvent) => { if(event.key === "Escape") setPlace(undefined); };
        document.addEventListener("pointerdown", close);
        document.addEventListener("keydown", onKey);
        window.addEventListener("resize", close);
        return () => {
            document.removeEventListener("pointerdown", close);
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("resize", close);
        };
    }, [open]);
    const toggle = () => {
        setShown(undefined);
        if(open || !anchor.current) return setPlace(undefined);
        const box = anchor.current.getBoundingClientRect();
        const place: CSSProperties = align === "end"
            ? { top: box.bottom, right: document.documentElement.clientWidth - box.right }
            : { top: box.bottom, left: box.left };
        // No taller than the screen under it: it scrolls.
        place.maxHeight = document.documentElement.clientHeight - box.bottom - SCREEN_GAP;
        if(!loadItems) return setPlace(place);
        loadItems().then((loaded) => {
            setShown(loaded);
            setPlace(place);
        }).catch(() => setPlace(undefined));
    };
    return (
        <span {...rest} ref={anchor} className={KEY + (className ? " " + className : "")}>
            <IToolbarButton title={title} disabled={!loadItems && items.length === 0} pressed={open} onClick={toggle}>
                {icon}
            </IToolbarButton>
            {open && createPortal(
                <ul ref={menu} role="menu" className="iToolbarMenu-list" style={place}>
                    {(shown ?? items).map((item) =>
                        <li key={item.key} role="menuitem" title={item.title} aria-disabled={!item.onClick && !item.submenu}
                            className={"iToolbarMenu-item" + (item.onClick || item.submenu ? "" : " disabled")}
                            onClick={() => {
                                if(item.submenu) {
                                    item.submenu().then(setShown).catch(() => setPlace(undefined));
                                    return;
                                }
                                if(!item.onClick) return;
                                setPlace(undefined);
                                item.onClick();
                            }}>
                            <span className="iToolbarMenu-button">
                                {item.icon}
                                {item.label}
                            </span>
                        </li>)}
                </ul>, document.body)}
        </span>
    )
}

const IToolbarMenu = (props: IToolbarMenuProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIToolbarMenu}
        props={props}
    />
}

IToolbarMenu.key = KEY;
IToolbarMenu.Default = DefaultIToolbarMenu;

export default IToolbarMenu;

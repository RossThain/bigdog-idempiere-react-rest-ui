import './menuTreePopup.css'
import {type ComponentProps, type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import ITree from "../../../components/tree/ITree";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import type {MenuNode} from "../../../rest/types";
import type {OpenOptions} from "../../../registry/openers";
import useMenu, {useLoadMenu} from "../../domain/useMenu";
import {filterMenu, MENU_KINDS, type MenuKind} from "../../domain/menuTree";
import MenuEntry from "../menuEntry/MenuEntry";
import MenuIcon from "../menuIcon/MenuIcon";
import MenuTreeButton from "../menuTreeButton/MenuTreeButton";
import MenuTreeToolbar from "../menuTreeToolbar/MenuTreeToolbar";
import MenuTreeTool from "../menuTreeTool/MenuTreeTool";
import MenuKindFilter from "../menuKindFilter/MenuKindFilter";
import MenuKindFilterOption from "../menuKindFilterOption/MenuKindFilterOption";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "menuTreePopup" as const;

// The labels and icons of ZK's menu filter (`MenuTreeFilterPanel`), in its order.
const KIND_LABEL: Record<MenuKind, string> = {
    report: "Report",
    process: "Process",
    workflow: "Workflow",
    window: "Window",
    form: "Special Form",
    info: "Info Window",
};
const KIND_ACTION: Record<MenuKind, string> = { report: "R", process: "P", workflow: "F", window: "W", form: "X", info: "I" };

export interface MenuTreePopupProps extends ComponentProps<"div"> {
    onOpen: (entry: MenuNode, options?: OpenOptions) => void;
}

// ZK's header menu button (`HeaderPanel`): opens the login role's menu tree in a popup under it,
// 600px wide and 90% of the window high. Alt+M opens it, Esc or a click elsewhere closes it, and
// opening an entry closes it. Under the tree: Expand Tree, which opens or closes every folder, and
// the filter, which hides kinds of entry or flattens the tree.
const DefaultMenuTreePopup = ({ className, onOpen, ...rest }: MenuTreePopupProps) => {
    const hasMenu = useLoadMenu();
    const entries = useMenu((state) => state.entries);
    const loading = useMenu((state) => state.loading);
    const error = useMenu((state) => state.error);
    const expanded = useMenu((state) => state.expanded);
    const selectedId = useMenu((state) => state.selectedId);
    const hiddenKinds = useMenu((state) => state.hiddenKinds);
    const flatView = useMenu((state) => state.flatView);
    const { setExpanded, expandAll, setKindShown, setFlatView, opened } = useMenu.getState();

    const [ open, setOpen ] = useState(false);
    const [ filterOpen, setFilterOpen ] = useState(false);
    const [ allExpanded, setAllExpanded ] = useState(false);
    const [ left, setLeft ] = useState(0);
    const root = useRef<HTMLDivElement>(null);
    const filter = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const popup = useRef<HTMLDivElement>(null);

    const shown = useMemo(() => filterMenu(entries, hiddenKinds, flatView), [entries, hiddenKinds, flatView]);

    // Opened under the button from its left edge, moved left as far as it must to stay on screen.
    useLayoutEffect(() => {
        const rect = button.current?.getBoundingClientRect();
        const width = popup.current?.offsetWidth ?? 0;
        if(open && rect) setLeft(Math.min(0, document.documentElement.clientWidth - rect.left - width));
    }, [open]);

    const hide = () => {
        setOpen(false);
        setFilterOpen(false);
    }

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if(e.altKey && !e.ctrlKey && e.key.toLowerCase() === "m") {
                e.preventDefault();
                setOpen(true);
            }
            else if(e.key === "Escape") {
                setOpen(false);
                setFilterOpen(false);
            }
        }
        const onDown = (e: PointerEvent) => {
            const target = e.target as Node;
            if(!root.current?.contains(target)) setOpen(false);
            if(!filter.current?.contains(target)) setFilterOpen(false);
        }
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onDown);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onDown);
        }
    }, []);

    const openEntry = (node: MenuNode, options?: OpenOptions) => {
        hide();
        opened(node);
        onOpen(node, options);
    }

    const toggleAll = () => {
        expandAll(!allExpanded);
        setAllExpanded(!allExpanded);
    }

    const message = error ? error.message || error.title : !hasMenu ? t("No menu for this role") : "";

    return (
        <div {...rest} ref={root} className={"menuTreePopup" + (open ? " open" : "") + (className ? " " + className : "")}>
            <MenuTreeButton ref={button} open={open} onClick={() => open ? hide() : setOpen(true)} />
            <div ref={popup} className="menuTreePopup-panel" hidden={!open} style={{ left } as CSSProperties}>
                <ITree className="menuTreePopup-tree" aria-busy={loading} aria-label={t("Menu")}>
                    {shown.map((node) =>
                        <MenuEntry key={node.id} node={node} expanded={expanded} selectedId={selectedId}
                            onExpandChange={setExpanded} onOpen={openEntry} />)}
                </ITree>
                {message && <IErrorMessage className="menuTreePopup-message">{message}</IErrorMessage>}
                <MenuTreeToolbar>
                    <MenuTreeTool pressed={allExpanded} onClick={toggleAll}>{t("Expand Tree")}</MenuTreeTool>
                    <MenuKindFilter ref={filter} open={filterOpen} onOpenChange={setFilterOpen}>
                        {MENU_KINDS.map((kind) =>
                            <MenuKindFilterOption key={kind} checked={!hiddenKinds.has(kind)}
                                onCheckChanged={(on) => setKindShown(kind, on)}>
                                <MenuIcon action={KIND_ACTION[kind]} />
                                {t(KIND_LABEL[kind])}
                            </MenuKindFilterOption>)}
                        <MenuKindFilterOption checked={flatView} onCheckChanged={setFlatView}>
                            {t("Flat View")}
                        </MenuKindFilterOption>
                    </MenuKindFilter>
                </MenuTreeToolbar>
            </div>
        </div>
    )
}

const MenuTreePopup = (props: MenuTreePopupProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuTreePopup}
        props={props}
    />
}

MenuTreePopup.key = KEY;
MenuTreePopup.Default = DefaultMenuTreePopup;

export default MenuTreePopup;

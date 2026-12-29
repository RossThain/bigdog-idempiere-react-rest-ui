import './shellDrawer.css'
import {useEffect, useRef, type ComponentProps, type ReactNode} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import UserPanel from "../userPanel/UserPanel";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "shellDrawer" as const;

export interface ShellDrawerProps extends ComponentProps<"div"> {
    open: boolean;
    onClose: () => void;
    // What the wide header holds beside its logo: the menu search and button.
    tools?: ReactNode;
    // The user panel's, and whether some tab has edits.
    userLinks?: ReactNode;
    unsaved?: boolean;
}

// The side panel on a screen too narrow to keep it beside the tabs: it slides over them from the
// left, under who is logged in and the
// menu search, which the narrow header has no room for. The close button, a tap
// beside it or Escape closes it. Its content stays while it is closed, so it keeps its state.
const DefaultShellDrawer = ({ className, open, onClose, tools, userLinks, unsaved, children, ...rest }: ShellDrawerProps) => {
    const panel = useRef<HTMLElement>(null);
    // Focus moves into the drawer, and back where it was once it closes.
    useEffect(() => {
        if(!open) return;
        const before = document.activeElement as HTMLElement | null;
        panel.current?.focus();
        return () => before?.focus();
    }, [open]);
    return (
        <div {...rest} hidden={!open} className={KEY + (className ? " " + className : "")}
             onClick={(event) => { if(event.target === event.currentTarget) onClose(); }}
             onKeyDown={(event) => {
                 // One that closed the search results leaves the drawer open.
                 if(event.key === "Escape" && !event.defaultPrevented) onClose();
             }}>
            <aside ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Side panel")} className="shellDrawer-panel">
                <div className="shellDrawer-head">
                    <UserPanel links={userLinks} unsaved={unsaved} />
                    <button type="button" className="shellDrawer-close" title={t("Close")} aria-label={t("Close")} onClick={onClose}>
                        <IIcon glyph={GLYPH.times} />
                    </button>
                </div>
                <div className="shellDrawer-body">
                    {tools && <div className="shellDrawer-tools">{tools}</div>}
                    <div className="shellDrawer-content">{children}</div>
                </div>
            </aside>
        </div>
    )
}

const ShellDrawer = (props: ShellDrawerProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultShellDrawer}
        props={props}
    />
}

ShellDrawer.key = KEY;
ShellDrawer.Default = DefaultShellDrawer;

export default ShellDrawer;

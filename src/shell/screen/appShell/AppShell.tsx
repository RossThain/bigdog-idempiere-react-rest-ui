import './appShell.css'
import {type ComponentProps, type MouseEvent, type ReactNode, useCallback, useEffect, useState} from "react";
import {flushSync} from "react-dom";
import IContextMenu, {type IContextMenuItem, type IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import IResizableDiv from "../../../components/resizableDiv/div/IResizableDiv";
import ITabList from "../../../components/tab/ITabList";
import ITab from "../../../components/tab/ITab";
import ITabPanel from "../../../components/tab/ITabPanel";
import ShellDrawer from "../../component/shellDrawer/ShellDrawer";
import {MEDIA, useMediaQuery} from "../../../theme/media";
import ShellHeader from "../../component/shellHeader/ShellHeader";
import TabContent from "../../component/tabContent/TabContent";
import {HOME_KEY, type OpenTab} from "../../domain/useTabs";
import {neighbour} from "../../domain/splitView";
import useSplitView from "../../domain/useSplitView";
import ConfirmDialog from "../../../windowKit/component/confirmDialog/ConfirmDialog";
import {TabHelpContext, type HelpTopic} from "../../../registry/help";
import {TabCloseContext, TabTitleContext, TabUnsavedContext} from "../../../registry/openers";
import type {MenuNode} from "../../../rest/types";
import {t} from "../../../registry/translate";

const KEY = "appShell" as const;

// The logged-in layout, as ZK's desktop: the header, a resizable side panel, the Home tab (which
// can't be closed) and the open tabs. At the tab strip's right, as ZK's: a button to the Home tab
// and one to hide the header (and show it again). Each tab shows its entry's icon, when `tabIcon` gives one, and the
// title its content sets (`useSetTabTitle`), else the entry's name. A tab with
// edits asks before its close button closes it (`useSetTabUnsaved`). A right click on a tab has ZK's menu for closing it or
// the others. Not in ZK: the same menu adds the tab to a split view, a second area on the right with tabs of its
// own, or takes it back out. Controlled: the header's tools, the side panel's and Home
// tab's content and the tabs come from whoever renders it (`LoggedIn.tsx`).
export interface AppShellProps extends ComponentProps<"div"> {
    headerTools?: ReactNode;
    side?: ReactNode;
    home?: ReactNode;
    tabs: OpenTab[];
    activeKey?: string;
    onTabSelect: (key: string) => void;
    onTabClose: (key: string) => void;
    onTabTitle?: (key: string, title?: string) => void;
    onTabUnsaved?: (key: string, unsaved: boolean) => void;
    onTabHelp?: (key: string, help?: HelpTopic) => void;
    tabIcon?: (entry: MenuNode) => ReactNode;
    // The user panel's links besides its own.
    userLinks?: ReactNode;
    // The help panel, opened and closed from the tab strip.
    help?: ReactNode;
}

const HELP_KEY = "idempiere-help-open";

// Gives a tab's content its title setter, a way to say it has edits and one to close its tab, the same
// between renders while the functions given are.
const TabHandles = ({ tabKey, onTabTitle, onTabUnsaved, onTabHelp, onTabClose, children }: { tabKey: string; onTabHelp?: AppShellProps["onTabHelp"]; onTabTitle?: AppShellProps["onTabTitle"];
                    onTabUnsaved?: AppShellProps["onTabUnsaved"]; onTabClose: AppShellProps["onTabClose"]; children: ReactNode }) => {
    const setTitle = useCallback((title?: string) => onTabTitle?.(tabKey, title), [tabKey, onTabTitle]);
    const setUnsaved = useCallback((unsaved: boolean) => onTabUnsaved?.(tabKey, unsaved), [tabKey, onTabUnsaved]);
    const setHelp = useCallback((help?: HelpTopic) => onTabHelp?.(tabKey, help), [tabKey, onTabHelp]);
    const close = useCallback(() => onTabClose(tabKey), [tabKey, onTabClose]);
    return (
        <TabTitleContext.Provider value={setTitle}>
            <TabUnsavedContext.Provider value={setUnsaved}>
                <TabCloseContext.Provider value={close}>
                    <TabHelpContext.Provider value={setHelp}>{children}</TabHelpContext.Provider>
                </TabCloseContext.Provider>
            </TabUnsavedContext.Provider>
        </TabTitleContext.Provider>
    );
}

const DefaultAppShell = ({ className, headerTools, side, home, tabs, activeKey, onTabSelect, onTabClose, onTabTitle, onTabUnsaved, onTabHelp, tabIcon, userLinks, help, ...rest }: AppShellProps) => {
    const [ headerHidden, setHeaderHidden ] = useState(false);
    const [ helpOpen, setHelpOpen ] = useState(() => localStorage.getItem(HELP_KEY) === "Y");
    const showHelp = (open: boolean) => {
        setHelpOpen(open);
        localStorage.setItem(HELP_KEY, open ? "Y" : "N");
    };
    const unsaved = tabs.some((tab) => tab.unsaved);
    // The tabs waiting for an answer to whether to close them, asked about one after another.
    const [ closingTabs, setClosingTabs ] = useState<OpenTab[]>([]);
    const closing: OpenTab | undefined = closingTabs[0];
    // A right click's menu, and the tab it is on: none for Home.
    const [ tabMenu, setTabMenu ] = useState<{ at: IContextMenuPoint; tab?: OpenTab }>();
    const compact = useMediaQuery(MEDIA.compact);
    // A narrow screen has no room for the split view.
    const { main, split, shown, add, remove } = useSplitView(tabs, activeKey, !compact);
    const isSplit = split.length > 0;
    const sideOf = (key: string) => split.some((tab) => tab.key === key) ? split : main;
    // Closing the active tab shows its neighbour on the same side.
    const closeTab = (key: string) => {
        const next = key === activeKey ? neighbour(sideOf(key), key) : undefined;
        if(next !== undefined) onTabSelect(next);
        onTabClose(key);
    };
    // The tab the drawer was opened over: opening another entry from it shows another tab, so closes it.
    const [ drawerOver, setDrawerOver ] = useState<{ tab?: string }>();
    const drawerOpen = drawerOver !== undefined && drawerOver.tab === activeKey;
    // The tools' own keys, Alt+G (search) and Alt+M (menu), can't reach them in a closed drawer: it is
    // opened first, before they hear the key.
    useEffect(() => {
        if(!compact) return;
        const onKey = (event: KeyboardEvent) => {
            if(event.altKey && !event.ctrlKey && (event.code === "KeyG" || event.code === "KeyM"))
                flushSync(() => setDrawerOver({ tab: activeKey }));
        };
        document.addEventListener("keydown", onKey, true);
        return () => document.removeEventListener("keydown", onKey, true);
    }, [compact, activeKey]);
    // Closes the tabs, asking about each with edits, then shows this one.
    const closeTabs = (closed: OpenTab[], showing?: string) => {
        for(const tab of closed) if(!tab.unsaved) closeTab(tab.key);
        setClosingTabs(closed.filter((tab) => tab.unsaved));
        if(showing !== undefined) onTabSelect(showing);
    };
    // ZK's (WindowContainer), after the split view's: a tab has only those with something to close, among the tabs on
    // its side, Home always just the last.
    const tabMenuItems = (tab: OpenTab | undefined): IContextMenuItem[] => {
        const all: IContextMenuItem = { key: "all", label: t("Close All Windows"), onClick: () => closeTabs(tabs, HOME_KEY) };
        if(!tab) return [all];
        const inSplit = split.some(({ key }) => key === tab.key);
        const side = inSplit ? split : main;
        const index = side.findIndex(({ key }) => key === tab.key);
        const move = () => {
            (inSplit ? remove : add)(tab.key);
            onTabSelect(tab.key);
        };
        return [
            ...(!compact ? [{ key: "split", label: inSplit ? t("Remove from Split View") : t("Add to Split View"), onClick: move }] : []),
            { key: "close", label: t("Close Window"), onClick: () => closeTabs([tab]) },
            ...(side.length > 1 ? [{ key: "others", label: t("Close Other Windows"), onClick: () => closeTabs(side.filter(({ key }) => key !== tab.key), tab.key) }] : []),
            ...(index > 0 ? [{ key: "left", label: t("Close Windows to the Left"), onClick: () => closeTabs(side.slice(0, index), tab.key) }] : []),
            ...(index < side.length - 1 ? [{ key: "right", label: t("Close Windows to the Right"), onClick: () => closeTabs(side.slice(index + 1), tab.key) }] : []),
            ...(tabs.length > 1 ? [all] : []),
        ];
    };
    const onTabMenu = (tab?: OpenTab) => (event: MouseEvent) => {
        event.preventDefault();
        setTabMenu({ at: { x: event.clientX, y: event.clientY }, tab });
    };
    const tabHeader = (tab: OpenTab, shownKey?: string) =>
        <ITab key={tab.key} selected={tab.key === shownKey} title={tab.title ?? tab.entry.description}
              icon={tabIcon?.(tab.entry)}
              onTabSelect={() => onTabSelect(tab.key)} onTabClose={() => closeTabs([tab])}
              onContextMenu={onTabMenu(tab)}>
            {tab.title ?? tab.entry.name}
        </ITab>;
    // Which side a tab's content is on. With a split view, working in the other side makes its tab the active one.
    const panel = (key: string) => {
        const activate = () => { if(isSplit && key !== activeKey) onTabSelect(key); };
        return {
            hidden: key !== shown.main && key !== shown.split,
            className: !isSplit ? undefined : (sideOf(key) === split ? "split" : "main") + (key === activeKey ? " active" : ""),
            onFocusCapture: activate,
            onPointerDownCapture: activate,
        };
    };
    const tools =
        <span className="appShell-tabTools">
            {help && <button type="button" className="appShell-tabTool" title={t("Context Help")} aria-label={t("Context Help")} aria-pressed={helpOpen}
                             onClick={() => showHelp(!helpOpen)}><IIcon glyph={GLYPH.help} /></button>}
            <button type="button" className="appShell-tabTool home" title={t("Home")} aria-label={t("Home")}
                    onClick={() => onTabSelect(HOME_KEY)}><IIcon glyph={GLYPH.home} /></button>
            <button type="button" className="appShell-tabTool"
                    title={headerHidden ? t("Show the header") : t("Hide the header")}
                    aria-label={headerHidden ? t("Show the header") : t("Hide the header")}
                    onClick={() => setHeaderHidden(!headerHidden)}>
                <IIcon glyph={headerHidden ? GLYPH.angleDoubleDown : GLYPH.angleDoubleUp} />
            </button>
        </span>;
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            {!headerHidden && <ShellHeader tools={headerTools} userLinks={userLinks} unsaved={unsaved} onDrawerOpen={compact ? () => setDrawerOver({ tab: activeKey }) : undefined} />}
            <div className="appShell-body">
                {compact
                    ? <ShellDrawer open={drawerOpen} tools={headerTools} userLinks={userLinks} unsaved={unsaved} onClose={() => setDrawerOver(undefined)}>{side}</ShellDrawer>
                    : <IResizableDiv direction={IResizableDiv.direction.west} className="appShell-side">
                        {side}
                    </IResizableDiv>}
                <main className={"appShell-tabs" + (isSplit ? " withSplit" : "")}>
                    <ITabList>
                        <ITab selected={shown.main === HOME_KEY} onContextMenu={onTabMenu()} onTabSelect={() => onTabSelect(HOME_KEY)}>{t("Home")}</ITab>
                        {main.map((tab) => tabHeader(tab, shown.main))}
                        {!isSplit && tools}
                    </ITabList>
                    {isSplit && <ITabList className="split" aria-label={t("Split View")}>
                        {split.map((tab) => tabHeader(tab, shown.split))}
                        {tools}
                    </ITabList>}
                    <ITabPanel {...panel(HOME_KEY)}>{home}</ITabPanel>
                    {/* All in one list, whichever side they are on, so moving one keeps what it holds. */}
                    {tabs.map((tab) =>
                        <ITabPanel key={tab.key} {...panel(tab.key)}>
                            <TabHandles tabKey={tab.key} onTabTitle={onTabTitle} onTabHelp={onTabHelp} onTabUnsaved={onTabUnsaved} onTabClose={onTabClose}>
                                <TabContent entry={tab.entry} record={tab.record} newRecord={tab.newRecord}
                                            newValues={tab.newValues} filter={tab.filter} />
                            </TabHandles>
                        </ITabPanel>)}
                </main>
                {help && helpOpen && (compact
                    ? <aside className="appShell-help over" aria-label={t("Context Help")}>
                        <button type="button" className="appShell-tabTool" title={t("Close")} aria-label={t("Close")} onClick={() => showHelp(false)}><IIcon glyph={GLYPH.times} /></button>
                        {help}
                    </aside>
                    : <IResizableDiv direction={IResizableDiv.direction.east} className="appShell-help">{help}</IResizableDiv>)}
            </div>
            {/* ZK's message (CloseUnSave?), headed by the window's title without its "*". */}
            {closing &&
                <ConfirmDialog key={closing.key} heading={(closing.title ?? closing.entry.name).replace(/^\*/, "")} icon={ConfirmDialog.questionIcon}
                               message={t("There are unsaved changes - are you sure to close?")} confirmLabel={t("Close")}
                               onConfirm={() => {
                                   setClosingTabs(closingTabs.slice(1));
                                   closeTab(closing.key);
                               }}
                               onCancel={() => setClosingTabs(closingTabs.slice(1))} />}
            {tabMenu && <IContextMenu at={tabMenu.at} items={tabMenuItems(tabMenu.tab)} onClose={() => setTabMenu(undefined)} />}
        </div>
    )
}

// Registered by key, like every component, so it can be replaced.
const AppShell = (props: AppShellProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAppShell}
        props={props}
    />
}

AppShell.key = KEY;
AppShell.Default = DefaultAppShell;

export default AppShell;

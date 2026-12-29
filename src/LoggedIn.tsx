import {useState} from "react";
import AppShell from "./shell/screen/appShell/AppShell";
import useTabs from "./shell/domain/useTabs";
import MenuSearch from "./menu/component/menuSearch/MenuSearch";
import MenuTreePopup from "./menu/component/menuTreePopup/MenuTreePopup";
import MenuIcon from "./menu/component/menuIcon/MenuIcon";
import SidePanel from "./dashboard/component/sidePanel/SidePanel";
import GadgetsDialog from "./dashboard/component/gadgetsDialog/GadgetsDialog";
import FeedbackMenu from "./feedback/component/feedbackMenu/FeedbackMenu";
import HelpPanel from "./help/component/helpPanel/HelpPanel";
import PreferenceLink from "./adWindow/component/preferenceLink/PreferenceLink";
import HomePage from "./dashboard/screen/homePage/HomePage";
import ComponentRenderer from "./registry/ComponentRenderer";
import {OpenEntryContext, type OpenOptions} from "./registry/openers";
import usePermalink from "./windowKit/domain/usePermalink";
import type {MenuNode} from "./rest/types";

const KEY = "loggedIn" as const;

// No props of its own; an interface so it can be extended by declaration merging.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LoggedInProps {}

// Wires the features together once logged in: the header's menu search and menu button both open
// entries in the shell's tabs, each tab showing its entry's menu icon, and so can any feature through `useOpenEntry` (a zoom, a gadget).
// The side panel and the Home tab show the dashboard's gadgets. What a tab shows comes from the
// openers `App` provides.
const DefaultLoggedIn = () => {
    const { tabs, activeKey, open, select, close, setTitle, setUnsaved, setHelp } = useTabs();
    const [ managingGadgets, setManagingGadgets ] = useState(false);
    usePermalink(open);
    const openFromMenu = (entry: MenuNode, options?: OpenOptions) => open(entry, undefined, options);
    return (
        <OpenEntryContext.Provider value={open}>
            <AppShell
                headerTools={<>
                    <MenuSearch onOpen={openFromMenu} />
                    <MenuTreePopup onOpen={openFromMenu} />
                </>}
                side={<SidePanel />}
                home={<HomePage />}
                tabs={tabs} activeKey={activeKey} onTabSelect={select} onTabClose={close} onTabTitle={setTitle} onTabUnsaved={setUnsaved} onTabHelp={setHelp}
                userLinks={<>
                    <FeedbackMenu />
                    <PreferenceLink onManageGadgets={() => setManagingGadgets(true)} />
                </>}
                help={<HelpPanel topic={tabs.find((tab) => tab.key === activeKey)?.help} />}
                tabIcon={(entry) => <MenuIcon action={entry.action} />} />
            {managingGadgets && <GadgetsDialog onClose={() => setManagingGadgets(false)} />}
        </OpenEntryContext.Provider>
    );
}

const LoggedIn = (props: LoggedInProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLoggedIn}
        props={props}
    />
}

LoggedIn.key = KEY;
LoggedIn.Default = DefaultLoggedIn;

export default LoggedIn;

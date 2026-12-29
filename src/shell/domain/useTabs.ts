import {useCallback, useState} from "react";
import type {HelpTopic} from "../../registry/help";
import type {MenuNode} from "../../rest/types";
import type {OpenerRecord, OpenOptions} from "../../registry/openers";

export interface OpenTab {
    key: string;
    entry: MenuNode;
    // The record it opened at, for a zoom.
    record?: OpenerRecord;
    // Opened on a new record, with these values, or showing only these records.
    newRecord?: boolean;
    newValues?: OpenOptions["newValues"];
    filter?: string;
    // What it shows set in place of the entry's name, as a window names its record.
    title?: string;
    // It has edits that closing it would lose.
    unsaved?: boolean;
    // What it shows, for the help panel.
    help?: HelpTopic;
}

// The Home tab's key: always there, shown when no other tab is.
export const HOME_KEY = "home";

// Numbers the tabs opened from an entry, so each has its own key.
let entryTabs = 0;

interface TabsState {
    tabs: OpenTab[];
    activeKey?: string;
}

// The open tabs, after the Home tab. Opening an entry always opens another tab, even when it is already open, as ZK
// does; zooming to a record already open shows its tab again; closing the shown tab shows its neighbour. Held in React state, so the tabs go when the shell unmounts at logout.
const useTabs = () => {
    const [ { tabs, activeKey }, setState ] = useState<TabsState>({ tabs: [], activeKey: HOME_KEY });

    // Kept the same between renders, as it is given to every tab through OpenEntryContext.
    const open = useCallback((entry: MenuNode, record?: OpenerRecord, options: OpenOptions = {}) => {
        const newRecord = options.newRecord || undefined;
        const key = record && !newRecord ? `${entry.action}${entry.targetId}:${record.tableId}:${record.id}`
            : `${entry.action}${entry.targetId}:${++entryTabs}`;
        setState((current) => {
            const found = current.tabs.some((tab) => tab.key === key);
            return { tabs: found ? current.tabs
            : [...current.tabs, { key, entry, record, newRecord, newValues: options.newValues, filter: options.filter }], activeKey: key };
        });
    }, []);

    const select = (key: string) => setState((current) => ({ ...current, activeKey: key }));

    const close = (key: string) => setState((current) => {
        const index = current.tabs.findIndex((tab) => tab.key === key);
        if(index < 0) return current;
        const tabs = current.tabs.filter((tab) => tab.key !== key);
        const activeKey = current.activeKey !== key ? current.activeKey
            : tabs[Math.min(index, tabs.length - 1)]?.key ?? HOME_KEY;
        return { tabs, activeKey };
    });

    // Kept the same between renders, as each tab's content calls it from an effect.
    const setTitle = useCallback((key: string, title?: string) => setState((current) => {
        const tab = current.tabs.find((open) => open.key === key);
        if(!tab || tab.title === title) return current;
        return { ...current, tabs: current.tabs.map((open) => open === tab ? { ...open, title } : open) };
    }), []);

    // As setTitle, called from an effect.
    const setUnsaved = useCallback((key: string, unsaved: boolean) => setState((current) => {
        const tab = current.tabs.find((open) => open.key === key);
        if(!tab || (tab.unsaved ?? false) === unsaved) return current;
        return { ...current, tabs: current.tabs.map((open) => open === tab ? { ...open, unsaved } : open) };
    }), []);

    // As setTitle, called from an effect.
    const setHelp = useCallback((key: string, help?: HelpTopic) => setState((current) =>
        ({ ...current, tabs: current.tabs.map((open) => open.key === key ? { ...open, help } : open) })), []);

    return { tabs, activeKey, open, select, close, setTitle, setUnsaved, setHelp };
}

export default useTabs;

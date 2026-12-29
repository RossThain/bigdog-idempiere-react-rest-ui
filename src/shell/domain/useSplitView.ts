import {useState} from "react";
import {type ShownTabs, splitTabs} from "./splitView";
import {HOME_KEY, type OpenTab} from "./useTabs";

// The split view: which tabs are in it, and adding or removing one. Without `allowed` (a narrow screen) every
// tab is in the main area, and those added come back when there is room.
const useSplitView = (tabs: OpenTab[], activeKey: string | undefined, allowed: boolean) => {
    const [ keys, setKeys ] = useState<string[]>([]);
    const [ last, setLast ] = useState<ShownTabs>({ main: HOME_KEY });
    // A closed tab is forgotten: a record's tab has the same key when it is opened again.
    const open = keys.filter((key) => tabs.some((tab) => tab.key === key));
    if(open.length < keys.length) setKeys(open);

    const view = splitTabs(tabs, activeKey ?? HOME_KEY, allowed ? open : [], last);
    if(allowed && (view.shown.main !== last.main || view.shown.split !== last.split)) setLast(view.shown);

    return {
        ...view,
        add: (key: string) => setKeys([...open.filter((other) => other !== key), key]),
        remove: (key: string) => setKeys(open.filter((other) => other !== key)),
    };
}

export default useSplitView;

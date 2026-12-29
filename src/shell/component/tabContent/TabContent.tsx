import {createElement, Suspense} from "react";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import type {MenuNode} from "../../../rest/types";
import {useOpener, type OpenerProps, type OpenerRecord} from "../../../registry/openers";
import EntryPlaceholder from "../entryPlaceholder/EntryPlaceholder";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "tabContent" as const;

export interface TabContentProps {
    entry: MenuNode;
    // The record a zoom opened it at.
    record?: OpenerRecord;
    // Opened on a new record, with these values, or showing only these records.
    newRecord?: boolean;
    newValues?: OpenerProps["newValues"];
    filter?: string;
}

// What a tab shows: the opener registered for the entry's action, else a placeholder.
// createElement, as ComponentRenderer does: the opener comes from the registry, not this render.
const DefaultTabContent = ({ entry, record, newRecord, newValues, filter }: TabContentProps) => {
    const opener = useOpener(entry.action);
    if(!opener) return <EntryPlaceholder entry={entry} />;
    // A plugin's opener may be lazy: it loads the first time an entry of its kind opens.
    return <Suspense fallback={<WindowLoading />}>{createElement(opener, { entry, record, newRecord, newValues, filter })}</Suspense>;
}

const TabContent = (props: TabContentProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultTabContent}
        props={props}
    />
}

TabContent.key = KEY;
TabContent.Default = DefaultTabContent;

export default TabContent;

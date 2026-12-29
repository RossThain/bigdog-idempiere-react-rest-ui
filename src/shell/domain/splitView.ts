import {HOME_KEY, type OpenTab} from "./useTabs";

// The tab each side showed last.
export interface ShownTabs {
    main: string;
    split?: string;
}

export interface SplitTabs {
    main: OpenTab[];
    // In the order they were added; none while there is no split view.
    split: OpenTab[];
    shown: ShownTabs;
}

// The open tabs shared between the main area and the split view beside it, and the one each shows: the side
// with the active tab shows that, the other what it showed last, or its last tab once that is gone. The main
// area always has Home.
export const splitTabs = (tabs: OpenTab[], activeKey: string, splitKeys: string[], last: ShownTabs): SplitTabs => {
    const split = splitKeys.flatMap((key) => tabs.find((tab) => tab.key === key) ?? []);
    const main = tabs.filter((tab) => !splitKeys.includes(tab.key));
    const has = (side: OpenTab[], key: string | undefined) => side.some((tab) => tab.key === key);
    const inSplit = has(split, activeKey);
    return { main, split, shown: {
        main: !inSplit ? activeKey : last.main === HOME_KEY || has(main, last.main) ? last.main : main.at(-1)?.key ?? HOME_KEY,
        split: inSplit ? activeKey : has(split, last.split) ? last.split : split.at(-1)?.key,
    } };
}

// What to show once a tab of a side is closed: its neighbour there.
export const neighbour = (side: OpenTab[], key: string): string | undefined => {
    const index = side.findIndex((tab) => tab.key === key);
    return index < 0 ? undefined : (side[index + 1] ?? side[index - 1])?.key;
}

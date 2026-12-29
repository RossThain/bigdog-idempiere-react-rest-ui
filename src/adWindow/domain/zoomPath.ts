// Where a zoom lands in a window, and the records above it: the steps of ZK's
// `AbstractADWindowContent.doZoomToDetail`. Plain TypeScript.

import type {WindowDefinition} from "../../rest/types";
import {parentTabIndex} from "./windowState";

// The first tab showing the table's records by their key: where a zoom to one of them lands, or
// -1 when no tab does.
export const zoomTab = (definition: WindowDefinition, tableId: number): number =>
    definition.tabs.findIndex((tab) => tab.tableId === tableId && tab.keyColumnName !== undefined);

export interface ZoomStep {
    tabIndex: number;
    // The record to show in the tab.
    id: number;
}

// Reads one column of one record: the id its link column points to.
export type LinkedIdReader = (tableName: string, id: number, columnName: string) => Promise<number | undefined>;

// The records to show from the first tab down to the zoomed one, found by walking up its link
// columns. Undefined when a link is missing, so the window can open as usual.
export const zoomPath = async (definition: WindowDefinition, tabIndex: number, id: number,
                               readLinkedId: LinkedIdReader): Promise<ZoomStep[] | undefined> => {
    const path: ZoomStep[] = [{ tabIndex, id }];
    let index = tabIndex;
    let parent = parentTabIndex(definition, index);
    while(parent !== undefined) {
        const tab = definition.tabs[index];
        if(!tab.linkColumnName) return undefined;
        const parentId = await readLinkedId(tab.tableName, path[0].id, tab.linkColumnName);
        if(parentId === undefined) return undefined;
        path.unshift({ tabIndex: parent, id: parentId });
        index = parent;
        parent = parentTabIndex(definition, index);
    }
    return path;
}

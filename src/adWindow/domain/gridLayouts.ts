import {create} from "zustand";
import {contextNumber, CTX} from "../../env/context";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {getTabCustomizations} from "../../rest/tabCustomizations";
import type {TabDefinition} from "../../rest/types";
import {parseCustom, type GridLayout} from "../../windowKit/domain/gridLayout";

// The user's own grid layouts, as ZK's Customize. ZK keeps them in AD_Tab_Customization, which REST
// can't write for a user's role: the ones made here are kept in the browser, and until one is, the
// one the user made in ZK is used.

const STORAGE_PREFIX = "idempiere-grid-layout:";

interface GridLayoutStore {
    layouts: Record<string, GridLayout | undefined>;
    // Column widths dragged but not saved, kept until the page is reloaded.
    resized: Record<string, Record<number, number> | undefined>;
}

export const useGridLayouts = create<GridLayoutStore>()(() => ({ layouts: {}, resized: {} }));

// A user's in a client; the Quick Form has its own.
export const layoutKey = (tabId: number, quickForm = false): string => {
    const { context } = useEnv.getState();
    return `${contextNumber(context, CTX.clientId)}:${contextNumber(context, CTX.userId)}:${tabId}${quickForm ? ":quickForm" : ""}`;
}

const readStored = (key: string): GridLayout | undefined => {
    try {
        const layout: GridLayout | null = JSON.parse(localStorage.getItem(STORAGE_PREFIX + key) ?? "null");
        return layout && Array.isArray(layout.fieldIds) ? layout : undefined;
    } catch {
        return undefined;
    }
}

// Reads the layouts of a window's tabs. Without them (a role that may not read ZK's) the
// dictionary's columns show, so it never fails.
export const loadGridLayouts = async (tabs: TabDefinition[]): Promise<void> => {
    const { context } = useEnv.getState();
    const clientId = contextNumber(context, CTX.clientId);
    const userId = contextNumber(context, CTX.userId);
    if(clientId === undefined || userId === undefined || tabs.length === 0) return;
    const saved = await runEnvRequest((authToken) => getTabCustomizations(authToken, clientId, userId, tabs.map((tab) => tab.id))).catch(() => []);
    const layouts: Record<string, GridLayout | undefined> = {};
    for(const { tabId, quickForm, custom, displayedGrid, hideEmpty } of saved) {
        layouts[layoutKey(tabId, quickForm)] = { ...parseCustom(custom), hideEmpty,
            mode: displayedGrid === "Y" ? "grid" : displayedGrid === "N" ? "form" : undefined };
    }
    for(const tab of tabs) {
        for(const key of [layoutKey(tab.id), layoutKey(tab.id, true)]) layouts[key] = readStored(key) ?? layouts[key];
    }
    useGridLayouts.setState((state) => ({ layouts: { ...state.layouts, ...layouts } }));
}

// Kept even with no columns chosen: the dictionary's, whatever the user made in ZK.
export const saveGridLayout = (key: string, layout: GridLayout) => {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(layout));
    useGridLayouts.setState((state) => ({ layouts: { ...state.layouts, [key]: layout }, resized: { ...state.resized, [key]: undefined } }));
}

export const resizeColumn = (key: string, fieldId: number, width: number) =>
    useGridLayouts.setState((state) => ({ resized: { ...state.resized, [key]: { ...state.resized[key], [fieldId]: width } } }));

// Whether a tab opens as a form: as the user chose, else as the dictionary says (GridTab.isSingleRow).
export const opensAsForm = (tab: TabDefinition): boolean => {
    const mode = useGridLayouts.getState().layouts[layoutKey(tab.id)]?.mode;
    return mode ? mode === "form" : tab.singleRow;
}

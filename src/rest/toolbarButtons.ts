import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {queryAllModels, queryModel} from "./models";
import {lookupId, type RawObject} from "./raw";

// A process a tab offers in the toolbar's Process menu besides its fields' buttons (AD_ToolBarButton).
export interface TabProcessButton {
    key: string;
    tabId: number;
    processId: number;
    name: string;
    description?: string;
    displayLogic: string;
    readOnlyLogic: string;
}

export interface ToolbarButtons {
    // The buttons kept from the role, by AD_ToolBarButton.ComponentName: on every tab, and by AD_Tab_ID.
    hidden: string[];
    hiddenInTab: Record<number, string[]>;
    processes: TabProcessButton[];
}

const text = (value: unknown) => typeof value === "string" ? value : "";

// Of these processes, those the role may run, with their names in the login language.
export const runnableProcesses = async (authToken: string, ids: number[]): Promise<Map<number, RawObject>> => {
    if(ids.length === 0) return new Map();
    const params = new URLSearchParams({ "$filter": ids.map((id) => `AD_Process_ID eq ${id}`).join(" or ") });
    const { data } = await HttpClient.get<{ processes?: RawObject[] }>(
        `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/processes?${params.toString().replaceAll("+", "%20")}`,
        { headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken } });
    return new Map((data.processes ?? []).map((process) => [Number(process.id), process]));
}

// A window's toolbar for a role, as ZK's ADWindow and ADTabpanel read it: any rule for the window or its tab
// (AD_ToolBarButtonRestrict) hides the button, whatever its IsExclude, and a role without Access Advanced has no
// advanced buttons.
export const getToolbarButtons = async (authToken: string, windowId: number, tabIds: number[], roleId: number): Promise<ToolbarButtons> => {
    const [ buttons, rules, roles ] = await Promise.all([
        queryAllModels(authToken, "ad_toolbarbutton", { filter: ["Action eq 'W'"], orderBy: ["AD_ToolBarButton_ID"],
            select: ["ComponentName", "AD_Tab_ID", "AD_Process_ID", "IsAdvancedButton", "DisplayLogic", "ReadOnlyLogic", "SeqNo"] }),
        queryAllModels(authToken, "ad_toolbarbuttonrestrict", { orderBy: ["AD_ToolBarButtonRestrict_ID"],
            filter: [`Action eq 'W' and (AD_Role_ID eq null or AD_Role_ID eq ${roleId}) and (AD_Window_ID eq null or AD_Window_ID eq ${windowId})`],
            select: ["AD_ToolBarButton_ID", "AD_Tab_ID"] }),
        queryModel(authToken, "ad_role", { filter: [`AD_Role_ID eq ${roleId}`], select: ["IsAccessAdvanced"] }),
    ]);
    const names = new Map(buttons.map(({ id, values }) => [id, text(values.ComponentName)]));
    const hidden = new Set<string>();
    const hiddenInTab: Record<number, string[]> = {};
    const hiddenIds = new Set<number>();
    for(const { values } of rules) {
        const buttonId = lookupId(values.AD_ToolBarButton_ID);
        const name = buttonId === undefined ? undefined : names.get(buttonId);
        if(buttonId === undefined || !name) continue;
        hiddenIds.add(buttonId);
        const tabId = lookupId(values.AD_Tab_ID);
        if(tabId === undefined) hidden.add(name);
        else (hiddenInTab[tabId] ??= []).push(name);
    }
    if(roles.records[0]?.values.IsAccessAdvanced === false) {
        for(const { values } of buttons) if(values.IsAdvancedButton === true) hidden.add(text(values.ComponentName));
    }

    const offered = buttons.flatMap(({ id, values }) => {
        const tabId = lookupId(values.AD_Tab_ID);
        const processId = lookupId(values.AD_Process_ID);
        return tabId !== undefined && processId !== undefined && tabIds.includes(tabId) && !hiddenIds.has(id)
            ? [{ id, tabId, processId, order: Number(values.SeqNo) || id, values }] : [];
    }).sort((a, b) => a.order - b.order);
    const processes = await runnableProcesses(authToken, [...new Set(offered.map(({ processId }) => processId))]);
    return { hidden: [...hidden], hiddenInTab, processes: offered.flatMap(({ id, tabId, processId, values }) => {
        const process = processes.get(processId);
        return process ? [{ key: `button-${id}`, tabId, processId, name: text(process.Name), description: text(process.Description) || undefined,
            displayLogic: text(values.DisplayLogic), readOnlyLogic: text(values.ReadOnlyLogic) }] : [];
    }) };
}

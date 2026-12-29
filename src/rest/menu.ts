import {HttpClient, iRestConfig} from "idempiere-rest-client";
import type {MenuNode, MenuTree} from "./types";
import {lookupId, optionalString, type RawObject, toLookup} from "./raw";

interface RawMenuTree {
    Name?: string;
    Description?: string;
    entries?: RawObject[];
}

const TARGET_COLUMNS = [
    "AD_Window_ID",
    "AD_Process_ID",
    "AD_Form_ID",
    "AD_InfoWindow_ID",
    "AD_Workflow_ID",
    "AD_Task_ID",
] as const;

const toMenuNode = (raw: RawObject): MenuNode => {
    const targetColumn = TARGET_COLUMNS.find((column) => lookupId(raw[column]) !== undefined);
    const action = toLookup(raw.Action)?.id;
    return {
        id: raw.id as number,
        name: String(raw.Name ?? ""),
        description: optionalString(raw.Description),
        action: typeof action === "string" ? action : undefined,
        targetId: targetColumn ? lookupId(raw[targetColumn]) : undefined,
        isSOTrx: raw.IsSOTrx === true,
        children: Array.isArray(raw.entries) ? (raw.entries as RawObject[]).map(toMenuNode) : [],
    };
}

export const getMenuTree = async (authToken: string, menuTreeId: number): Promise<MenuTree> => {
    const url = `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/menutree/${menuTreeId}`;
    const { data } = await HttpClient.get<RawMenuTree>(url, {
        headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
    });
    return {
        name: data.Name ?? "",
        description: optionalString(data.Description),
        entries: (data.entries ?? []).map(toMenuNode),
    };
}

// The entries a user opened last, kept where ZK keeps them so both UIs share them: an AD_Preference
// for the Menu window with Attribute `<role id>|RecentMenuItems` and Value the menu ids, most recent
// first, comma separated (`AbstractDesktop.updateRecentMenuItem`). No React.
import {createRecord, queryModel, updateRecord} from "../../rest/models";

const MENU_WINDOW_ID = 105;
const KEEP = 7;

export interface RecentMenuItems {
    preferenceId?: number;
    ids: number[];
}

const attributeFor = (roleId: number) => `${roleId}|RecentMenuItems`;

export const loadRecentMenuItems = async (authToken: string, userId: number, roleId: number): Promise<RecentMenuItems> => {
    const { records } = await queryModel(authToken, "ad_preference", {
        select: ["Value"],
        filter: [`Attribute eq '${attributeFor(roleId)}'`, `AD_User_ID eq ${userId}`, "PreferenceFor eq 'W'",
            `AD_Window_ID eq ${MENU_WINDOW_ID}`, "AD_Org_ID eq 0"],
        top: 1,
    });
    const record = records[0];
    if(!record) return { ids: [] };
    const value = String(record.values.Value ?? "");
    return { preferenceId: record.id, ids: value.split(",").map(Number).filter((id) => id > 0) };
}

// The list with `menuId` first, without repeats, at most 7.
export const withRecent = (ids: number[], menuId: number) => [menuId, ...ids.filter((id) => id !== menuId)].slice(0, KEEP);

export const saveRecentMenuItems = async (authToken: string, userId: number, roleId: number,
                                          recent: RecentMenuItems): Promise<RecentMenuItems> => {
    const value = recent.ids.join(",");
    if(recent.preferenceId) {
        await updateRecord(authToken, "ad_preference", recent.preferenceId, { Value: value });
        return recent;
    }
    const preferenceId = await createRecord(authToken, "ad_preference", {
        AD_Org_ID: 0,
        PreferenceFor: "W",
        Attribute: attributeFor(roleId),
        AD_User_ID: userId,
        AD_Window_ID: MENU_WINDOW_ID,
        Value: value,
    });
    return { ...recent, preferenceId };
}

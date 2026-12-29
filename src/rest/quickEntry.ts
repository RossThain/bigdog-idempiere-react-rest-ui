import {queryModel} from "./models";

// Whether a window can add or change records of a table by quick entry: its first level has a tab of the
// table with quick entry fields (AD_Field.IsQuickEntry).
export const hasQuickEntry = async (authToken: string, windowId: number, tableId: number): Promise<boolean> => {
    const { records: tabs } = await queryModel(authToken, "ad_tab",
        { filter: [`AD_Window_ID eq ${windowId} and AD_Table_ID eq ${tableId} and TabLevel eq 0`], select: ["Name"] });
    if(tabs.length === 0) return false;
    const { records: fields } = await queryModel(authToken, "ad_field",
        { filter: [`AD_Tab_ID in (${tabs.map(({ id }) => id).join(",")}) and IsQuickEntry eq true`], select: ["Name"], top: 1 });
    return fields.length > 0;
}

// AD_ToolBarButton_ID of a window's New button (`SystemIDs.TOOLBAR_BTN_ID_WINDOW_NEW`).
const NEW_BUTTON = 200031;

// Whether a rule (AD_ToolBarButtonRestrict) keeps the New button of a window's first tab from the role,
// as `MToolBarButtonRestrict.isNewButtonRestricted`: the client's rule over the system's, and one for the
// window over one for all. A rule for a tab under the first isn't about its New.
export const isNewRestricted = async (authToken: string, windowId: number, roleId: number): Promise<boolean> => {
    const { records } = await queryModel(authToken, "ad_toolbarbuttonrestrict", {
        filter: [`AD_ToolBarButton_ID eq ${NEW_BUTTON} and Action eq 'W' and AD_Tab_ID eq null`
            + ` and (AD_Role_ID eq null or AD_Role_ID eq ${roleId}) and (AD_Window_ID eq null or AD_Window_ID eq ${windowId})`],
        select: ["IsExclude", "AD_Window_ID"], orderBy: ["AD_Client_ID desc", "AD_Window_ID"], top: 1,
    });
    return records[0]?.values.IsExclude === true;
}

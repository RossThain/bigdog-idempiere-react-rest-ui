import {queryAllModels} from "./models";
import {lookupId} from "./raw";
import type {RecordValue} from "./types";

// A user's saved layout of a tab's grid, or of its Quick Form (AD_Tab_Customization).
export interface TabCustomization {
    tabId: number;
    quickForm: boolean;
    custom: string;
    // "Y" opens the tab as a grid, "N" as a form.
    displayedGrid?: string;
    hideEmpty: boolean;
}

const listKey = (value: RecordValue | undefined) => {
    const key = typeof value === "object" && value !== null ? value.id : value;
    return typeof key === "string" ? key : undefined;
}

// The ones ZK's Customize saved for a user. REST only reads them: the table is the System role's to
// write (docs/backend-limitations.md).
export const getTabCustomizations = async (authToken: string, clientId: number, userId: number, tabIds: number[]): Promise<TabCustomization[]> =>
    (await queryAllModels(authToken, "ad_tab_customization", {
        filter: [`AD_Client_ID eq ${clientId} and AD_User_ID eq ${userId} and AD_Tab_ID in (${tabIds.join(",")})`],
        orderBy: ["AD_Tab_Customization_ID"],
    })).flatMap(({ values }) => {
        const tabId = lookupId(values.AD_Tab_ID);
        return tabId === undefined ? [] : [{
            tabId,
            quickForm: values.IsQuickForm === true,
            custom: typeof values.Custom === "string" ? values.Custom : "",
            displayedGrid: listKey(values.IsDisplayedGrid),
            hideEmpty: values.IsAutoHideEmptyColumn === true || listKey(values.IsAutoHideEmptyColumn) === "Y",
        }];
    });

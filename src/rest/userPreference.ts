import {createRecord, queryModel} from "./models";

// The user's preferences (AD_UserPreference), made the first time as `MUserPreference.getUserPreference` does.
export const getUserPreferenceId = async (authToken: string, userId: number, clientId: number): Promise<number> => {
    const { records } = await queryModel(authToken, "ad_userpreference", { select: ["AutoCommit"], filter: [`AD_User_ID eq ${userId} and AD_Client_ID eq ${clientId}`] });
    return records[0]?.id ?? createRecord(authToken, "ad_userpreference", { AD_User_ID: userId, AD_Org_ID: 0 });
}

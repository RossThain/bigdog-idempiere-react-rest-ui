import {ACTIVE_OR_NOT, createRecord, deleteRecord, queryModel, updateRecord} from "./models";
import {lookupId, NO_RECORD} from "./raw";

// A field's preference (AD_Preference), the value new records start with, and who and where it is for.
export interface PreferenceScope {
    clientId: number;
    // 0 for every organization.
    organizationId: number;
    // Undefined for every user, or window.
    userId?: number;
    windowId?: number;
    // For a process's parameters: those of this process, or of every one when `null`. Left out for a
    // window's fields.
    processId?: number | null;
    // The field's column name.
    attribute: string;
}

export const preferenceFilter = ({ clientId, organizationId, userId, windowId, processId, attribute }: PreferenceScope): string => [
    `AD_Client_ID eq ${clientId}`, `AD_Org_ID eq ${organizationId}`, `AD_User_ID eq ${userId ?? null}`, `AD_Window_ID eq ${windowId ?? null}`,
    `AD_Process_ID eq ${processId ?? null}`, "AD_InfoWindow_ID eq null",
    `PreferenceFor eq '${processId === undefined ? "W" : "P"}'`, `Attribute eq '${attribute.replaceAll("'", "''")}'`,
    ACTIVE_OR_NOT,
].join(" and ");

const findPreferences = async (authToken: string, scope: PreferenceScope): Promise<number[]> =>
    (await queryModel(authToken, "ad_preference", { filter: [preferenceFilter(scope)], select: ["Value"] })).records.map(({ id }) => id);

export const savePreference = async (authToken: string, scope: PreferenceScope, value: string): Promise<void> => {
    const [ saved ] = await findPreferences(authToken, scope);
    if(saved !== undefined) return updateRecord(authToken, "ad_preference", saved, { Value: value, IsActive: true });
    // A column left out gets the server's default, this user's or an unrelated info window's, so none is said.
    await createRecord(authToken, "ad_preference", { AD_Org_ID: scope.organizationId, AD_User_ID: scope.userId ?? NO_RECORD,
        AD_Window_ID: scope.windowId ?? NO_RECORD, AD_Process_ID: scope.processId ?? NO_RECORD, AD_InfoWindow_ID: NO_RECORD,
        PreferenceFor: scope.processId === undefined ? "W" : "P",
        Attribute: scope.attribute, Value: value });
}

// How many there were to delete.
export const deletePreference = async (authToken: string, scope: PreferenceScope): Promise<number> => {
    const saved = await findPreferences(authToken, scope);
    for(const id of saved) await deleteRecord(authToken, "ad_preference", id);
    return saved.length;
}

// A preference for a process's parameter, whoever it is for.
export interface ProcessPreference {
    attribute: string;
    value: string;
    windowId?: number;
    processId?: number;
}

// The preferences that apply to a process's parameters for this login, in the order the server reads
// them at login (`Login.loadPreferences`), where a later one replaces an earlier one for the same place.
export const getProcessPreferences = async (authToken: string, processId: number, clientId: number, organizationId: number,
                                            userId: number): Promise<ProcessPreference[]> => {
    const { records } = await queryModel(authToken, "ad_preference", {
        select: ["Attribute", "Value", "AD_Window_ID", "AD_Process_ID"],
        filter: [`PreferenceFor eq 'P' and AD_InfoWindow_ID eq null and (AD_Process_ID eq null or AD_Process_ID eq ${processId})`
            + ` and AD_Client_ID in (0,${clientId}) and AD_Org_ID in (0,${organizationId})`
            + ` and (AD_User_ID eq null or AD_User_ID eq 0 or AD_User_ID eq ${userId})`],
        orderBy: ["Attribute", "AD_Client_ID", "AD_User_ID desc", "AD_Org_ID"], top: 1000,
    });
    return records.map(({ values }) => ({ attribute: String(values.Attribute ?? ""), value: String(values.Value ?? ""),
        windowId: lookupId(values.AD_Window_ID), processId: lookupId(values.AD_Process_ID) }));
}

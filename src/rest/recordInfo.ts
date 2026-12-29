import {createRecord, queryAllModels, queryModel, readExpanded, updateRecord} from "./models";
import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {lookupId, optionalString, toLookup, toRecordValue, type RawObject} from "./raw";

// AD_Role.PreferenceType: "C" client, "O" organization, "U" user, "N" none.
export const getPreferenceType = async (authToken: string, roleId: number): Promise<string> => {
    const type = (await queryModel(authToken, "ad_role", { filter: [`AD_Role_ID eq ${roleId}`], select: ["PreferenceType"] }))
        .records[0]?.values.PreferenceType;
    return typeof type === "object" && type !== null ? String(type.id) : String(type ?? "");
}

// Who made a record and last changed it, and when.
export interface RecordAudit {
    created: string;
    createdBy: string;
    updated: string;
    updatedBy: string;
    uid?: string;
}

// `key` is the record's id, or its UUID where the table has no single key.
export const getRecordAudit = async (authToken: string, tableName: string, key: number | string): Promise<RecordAudit> => {
    const { data } = await HttpClient.get<RawObject>(
        `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${tableName.toLowerCase()}/${key}?$select=Created,CreatedBy,Updated,UpdatedBy`,
        { headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken } });
    const user = (value: unknown) => toLookup(value)?.identifier ?? String(toRecordValue(value) ?? "");
    return { created: String(data.Created ?? ""), createdBy: user(data.CreatedBy), updated: String(data.Updated ?? ""),
        updatedBy: user(data.UpdatedBy), uid: optionalString(data.uid) };
}

export const getTableName = async (authToken: string, tableId: number): Promise<string> =>
    String((await queryModel(authToken, "ad_table", { filter: [`AD_Table_ID eq ${tableId}`], select: ["Name"] })).records[0]?.values.Name ?? "");

// A table's AD_Table_ID by its TableName; undefined when there is none.
export const getTableId = async (authToken: string, tableName: string): Promise<number | undefined> =>
    (await queryModel(authToken, "ad_table", { filter: [`TableName eq '${tableName.replaceAll("'", "''")}'`], select: ["TableName"] })).records[0]?.id;

// One column's change (AD_ChangeLog), with the values as iDempiere stores them: text, "NULL" for none.
export interface ChangeLogEntry {
    columnId: number;
    oldValue: string | null;
    newValue: string | null;
    created: string;
    createdBy: string;
    updated: string;
    updatedBy: string;
    // The changes saved together have the same one.
    trxName: string;
}

const NULL_VALUE = "NULL";

const loggedValue = (value: unknown): string | null =>
    value === null || value === undefined || value === NULL_VALUE ? null : String(value);

// A record's changes, or those of one of its columns, the latest first.
export const getChangeLog = async (authToken: string, tableId: number, recordId: number | undefined,
                                   uid: string | undefined, columnId?: number): Promise<ChangeLogEntry[]> => {
    const record = [recordId ? `Record_ID eq ${recordId}` : "", uid ? `Record_UU eq '${uid}'` : ""].filter(Boolean).join(" or ");
    if(!record) return [];
    const entries = await queryAllModels(authToken, "ad_changelog", {
        filter: [`AD_Table_ID eq ${tableId} and (${record})${columnId === undefined ? "" : ` and AD_Column_ID eq ${columnId}`}`],
        select: ["AD_Column_ID", "OldValue", "NewValue", "Created", "CreatedBy", "Updated", "UpdatedBy", "TrxName"],
        orderBy: ["Updated desc", "AD_ChangeLog_ID desc", "AD_ChangeLog_UU desc"],
    });
    const user = (value: unknown) => toLookup(value)?.identifier ?? String(value ?? "");
    return entries.map(({ values }) => ({
        columnId: lookupId(values.AD_Column_ID) ?? 0,
        oldValue: loggedValue(values.OldValue),
        newValue: loggedValue(values.NewValue),
        created: String(values.Created ?? ""),
        createdBy: user(values.CreatedBy),
        updated: String(values.Updated ?? ""),
        updatedBy: user(values.UpdatedBy),
        trxName: String(values.TrxName ?? ""),
    }));
}

// A column a change was logged for.
export interface LoggedColumn {
    id: number;
    columnName: string;
    // Its element's name, and that for a purchase window when it has another.
    name: string;
    purchaseName?: string;
    displayType: number;
    referenceValueId?: number;
}

export const getLoggedColumns = async (authToken: string, ids: number[]): Promise<LoggedColumn[]> => {
    if(ids.length === 0) return [];
    const columns = await readExpanded(authToken, "ad_column", ["ColumnName", "Name", "AD_Reference_ID", "AD_Reference_Value_ID"],
        "AD_Element_ID($select=Name,PO_Name)", `AD_Column_ID in (${ids.join(",")})`, "AD_Column_ID");
    return columns.map((column) => {
        const element = (column.AD_Element_ID ?? {}) as RawObject;
        return {
            id: Number(column.id),
            columnName: String(column.ColumnName ?? ""),
            name: optionalString(element.Name) ?? String(column.Name ?? ""),
            purchaseName: optionalString(element.PO_Name),
            displayType: lookupId(column.AD_Reference_ID) ?? 0,
            referenceValueId: lookupId(column.AD_Reference_Value_ID),
        };
    });
}

// The popup's tab a user last looked at, kept where ZK keeps it (`UserPreference.P_RECORD_INFO_DEFAULT_TAB`),
// so both UIs share it: "C" the change log, "T" the timeline.
export type RecordInfoTab = "C" | "T";

const TAB_PREFERENCE = "RecordInfoDefaultTab";

const tabPreference = async (authToken: string, userId: number) => (await queryModel(authToken, "ad_preference", {
    filter: [`AD_User_ID eq ${userId} and Attribute eq '${TAB_PREFERENCE}' and AD_Window_ID eq null and AD_Process_ID eq null and PreferenceFor eq 'W'`],
    select: ["Value"], top: 1,
})).records[0];

export const getRecordInfoTab = async (authToken: string, userId: number): Promise<RecordInfoTab> =>
    (await tabPreference(authToken, userId))?.values.Value === "T" ? "T" : "C";

export const saveRecordInfoTab = async (authToken: string, userId: number, tab: RecordInfoTab): Promise<void> => {
    const saved = await tabPreference(authToken, userId);
    if(!saved) await createRecord(authToken, "ad_preference",
        { AD_Org_ID: 0, AD_User_ID: userId, PreferenceFor: "W", Attribute: TAB_PREFERENCE, Value: tab });
    else if(saved.values.Value !== tab) await updateRecord(authToken, "ad_preference", saved.id, { Value: tab });
}

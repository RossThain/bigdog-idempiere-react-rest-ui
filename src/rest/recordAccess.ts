import {ACTIVE_OR_NOT, createRecord, deleteRecordByUid, queryAllModels, queryModel, updateRecordByUid} from "./models";
import {lookupId} from "./raw";

// Whether the role may lock records for its user alone (AD_Role.IsPersonalLock).
export const canLockRecords = async (authToken: string, roleId: number): Promise<boolean> =>
    (await queryModel(authToken, "ad_role", { filter: [`AD_Role_ID eq ${roleId}`], select: ["IsPersonalLock"] }))
        .records[0]?.values.IsPersonalLock === true;

export interface RecordLock {
    uid: string;
    locked: boolean;
}

// The user's private lock on a record (AD_Private_Access), if there ever was one.
export const getRecordLock = async (authToken: string, userId: number, tableId: number, recordId: number): Promise<RecordLock | undefined> => {
    const record = (await queryModel(authToken, "ad_private_access", { select: ["IsActive"],
        filter: [`AD_User_ID eq ${userId} and AD_Table_ID eq ${tableId} and Record_ID eq ${recordId} and ${ACTIVE_OR_NOT}`] })).records[0];
    return record?.uid ? { uid: record.uid, locked: record.values.IsActive === true } : undefined;
}

// Locks or unlocks it, as `GridTab.lock`: the row is kept, inactive while unlocked.
export const setRecordLock = async (authToken: string, userId: number, tableId: number, recordId: number, locked: boolean): Promise<void> => {
    const lock = await getRecordLock(authToken, userId, tableId, recordId);
    if(lock) await updateRecordByUid(authToken, "ad_private_access", lock.uid, { IsActive: locked });
    else await createRecord(authToken, "ad_private_access", { AD_User_ID: userId, AD_Table_ID: tableId, Record_ID: recordId, IsActive: locked });
}

// A role's rule for one record (AD_Record_Access).
export interface RecordAccessRule {
    // None for one not saved yet.
    uid?: string;
    roleId?: number;
    active: boolean;
    exclude: boolean;
    readOnly: boolean;
    dependentEntities: boolean;
}

export const getRecordAccess = async (authToken: string, clientId: number, tableId: number, recordId: number): Promise<RecordAccessRule[]> =>
    (await queryAllModels(authToken, "ad_record_access", { orderBy: ["AD_Role_ID"],
        filter: [`AD_Table_ID eq ${tableId} and Record_ID eq ${recordId} and AD_Client_ID eq ${clientId} and ${ACTIVE_OR_NOT}`] }))
        .map(({ uid, values }) => ({
            uid,
            roleId: lookupId(values.AD_Role_ID),
            active: values.IsActive === true,
            exclude: values.IsExclude === true,
            readOnly: values.IsReadOnly === true,
            dependentEntities: values.IsDependentEntities === true,
        }));

export const saveRecordAccess = async (authToken: string, tableId: number, recordId: number, rule: RecordAccessRule): Promise<void> => {
    const flags = { IsActive: rule.active, IsExclude: rule.exclude, IsReadOnly: rule.readOnly, IsDependentEntities: rule.dependentEntities };
    // A saved rule's role is part of its key.
    if(rule.uid) await updateRecordByUid(authToken, "ad_record_access", rule.uid, flags);
    else await createRecord(authToken, "ad_record_access", { ...flags, AD_Role_ID: rule.roleId ?? null, AD_Table_ID: tableId, Record_ID: recordId });
}

export const deleteRecordAccess = (authToken: string, uid: string): Promise<void> => deleteRecordByUid(authToken, "ad_record_access", uid);

export const getClientRoles = async (authToken: string, clientId: number): Promise<{ id: number; name: string }[]> =>
    (await queryAllModels(authToken, "ad_role", { select: ["Name"], filter: [`AD_Client_ID eq ${clientId}`], orderBy: ["Name", "AD_Role_ID"] }))
        .map((role) => ({ id: role.id, name: String(role.values.Name ?? "") }));

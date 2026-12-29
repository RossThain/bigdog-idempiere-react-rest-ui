import {createRecord, queryAllModels, queryModel, updateRecord} from "./models";
import {lookupId, optionalString} from "./raw";

// A saved query of ZK's Find window (AD_UserQuery): its name and its code, the conditions as ZK
// writes them (see `savedQuery.ts`).
export interface UserQuery {
    id: number;
    name: string;
    code: string;
    clientId: number;
    // Empty for a query shared with everyone (or with a role); 0 is also everyone's, as in ZK.
    userId?: number;
    roleId?: number;
    isDefault: boolean;
}

export interface UserQueryScope {
    tabId: number;
    clientId: number;
    userId: number;
    roleId: number;
}

// The queries the user may pick for a tab, by name, as `MUserQuery.get` finds them: the user's own
// (or user 0's) in the login client, those for all users in System or the login client, and those
// for the role or a role it includes.
export const getUserQueries = async (authToken: string, scope: UserQueryScope): Promise<UserQuery[]> => {
    const [ records, included ] = await Promise.all([
        // Every column, not a $select: a dictionary without AD_UserQuery.AD_Role_ID (the local
        // database's) refuses a request that names it.
        queryAllModels(authToken, "ad_userquery", {
            filter: [`AD_Tab_ID eq ${scope.tabId}`],
            orderBy: ["Name"],
        }),
        includedRoles(authToken, scope.roleId),
    ]);
    const roles = new Set([scope.roleId, ...included]);
    return records
        .map((record): UserQuery => ({
            id: record.id,
            name: String(record.values.Name ?? ""),
            code: optionalString(record.values.Code) ?? "",
            clientId: lookupId(record.values.AD_Client_ID) ?? 0,
            userId: lookupId(record.values.AD_User_ID),
            roleId: lookupId(record.values.AD_Role_ID),
            isDefault: record.values.IsDefault === true,
        }))
        .filter((query) => {
            const inClient = query.clientId === scope.clientId;
            if(query.userId !== undefined) return inClient && (query.userId === 0 || query.userId === scope.userId);
            if(query.roleId === undefined) return inClient || query.clientId === 0;
            return (inClient || query.clientId === 0) && roles.has(query.roleId);
        })
        .sort((a, b) => a.name.localeCompare(b.name));
}

// The roles the role includes (AD_Role_Included). A role that may not read them sees only queries
// for its own role, rather than none at all.
export const includedRoles = async (authToken: string, roleId: number): Promise<number[]> => {
    try {
        const records = await queryAllModels(authToken, "ad_role_included", {
            select: ["Included_Role_ID"],
            filter: [`AD_Role_ID eq ${roleId}`],
            orderBy: ["AD_Role_Included_ID"],
        });
        return records.flatMap((record) => lookupId(record.values.Included_Role_ID) ?? []);
    } catch {
        return [];
    }
}

// Whether the user may change the query, as `MUserQuery.userCanSave`: their own, in the login
// client, and not SQL.
export const canSaveUserQuery = (query: UserQuery, scope: UserQueryScope): boolean =>
    query.clientId === scope.clientId && query.userId === scope.userId && !query.code.startsWith("@SQL=");

// The tab's AD_Tab_UU, which ZK writes in each condition of a saved query: the record's `uid`.
export const getTabUU = async (authToken: string, tabId: number): Promise<string | undefined> => {
    const page = await queryModel(authToken, "ad_tab", { select: ["AD_Tab_ID"], filter: [`AD_Tab_ID eq ${tabId}`], top: 1 });
    return page.records[0]?.uid;
}

export interface UserQuerySave {
    // The query to change; left out, a new one for the user is made.
    id?: number;
    name: string;
    tabId: number;
    tableId: number;
    userId: number;
    code: string;
}

// Saves a query as ZK's Save does: a new one is the user's own.
export const saveUserQuery = async (authToken: string, save: UserQuerySave): Promise<number> => {
    if(save.id !== undefined) {
        await updateRecord(authToken, "ad_userquery", save.id, { Code: save.code, AD_Table_ID: save.tableId });
        return save.id;
    }
    return createRecord(authToken, "ad_userquery", {
        Name: save.name, AD_Tab_ID: save.tabId, AD_Table_ID: save.tableId, AD_User_ID: save.userId, Code: save.code,
    });
}

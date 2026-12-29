// The context: named values that windows, logic and requests read, as iDempiere's `Env` holds
// them. Global values use iDempiere's own names (`Env.java`), so display, read-only and mandatory
// logic such as `@#AD_Client_ID@` can be evaluated as the dictionary writes it. Plain TypeScript.

export type ContextValue = string | number | boolean;

export type Context = Record<string, ContextValue>;

// Names set at login.
export const CTX = {
    clientId: "#AD_Client_ID",
    clientName: "#AD_Client_Name",
    roleId: "#AD_Role_ID",
    roleName: "#AD_Role_Name",
    organizationId: "#AD_Org_ID",
    organizationName: "#AD_Org_Name",
    warehouseId: "#M_Warehouse_ID",
    userId: "#AD_User_ID",
    userName: "#AD_User_Name",
    language: "#AD_Language",
    // The user's preference Automatic Commit: "N" to be asked before moving on saves a record.
    autoCommit: "AutoCommit",
    // Not iDempiere names: the server keeps what was typed to log in, for Change Role; it keeps only the warehouse id, and reads the menu tree from the role.
    loginName: "#LoginName",
    // The ZK_THEME the server is set to, for a plugin's theme of that name.
    theme: "#ZK_THEME",
    warehouseName: "#M_Warehouse_Name",
    menuTreeId: "#AD_Tree_Menu_ID",
} as const;

export const contextNumber = (context: Context, name: string): number | undefined => {
    const value = context[name];
    return typeof value === "number" ? value : undefined;
}

export const contextString = (context: Context, name: string): string | undefined => {
    const value = context[name];
    return value === undefined ? undefined : String(value);
}

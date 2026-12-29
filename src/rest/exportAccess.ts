import {queryModel} from "./models";
import {lookupId} from "./raw";

// Whether a role may export a table's records, as `MRole.isCanExport`: the role may export and
// report, and its table access rules (AD_Table_Access) for either don't keep it off the table. A rule
// that includes other tables keeps it off this one (READ_TABLES_NOT_IN_TABLE_ACCESS_INCLUDE_LIST,
// which can turn that off, isn't read).
export const canExportTable = async (authToken: string, roleId: number, tableId: number): Promise<boolean> => {
    const [ roles, access ] = await Promise.all([
        queryModel(authToken, "ad_role", { filter: [`AD_Role_ID eq ${roleId}`], select: ["IsCanExport", "IsCanReport"] }),
        queryModel(authToken, "ad_table_access", {
            filter: [`AD_Role_ID eq ${roleId} and AccessTypeRule in ('E','R') and IsActive eq true`],
            select: ["AD_Table_ID", "AccessTypeRule", "IsExclude"],
            top: 1000,
        }),
    ]);
    const role = roles.records[0]?.values;
    if(role?.IsCanExport !== true || role.IsCanReport !== true) return false;
    const rules = access.records.map(({ values }) => ({
        rule: typeof values.AccessTypeRule === "object" ? values.AccessTypeRule?.id : values.AccessTypeRule,
        thisTable: lookupId(values.AD_Table_ID) === tableId,
        exclude: values.IsExclude === true,
    }));
    return ["E", "R"].every((kind) => {
        const own = rules.filter((rule) => rule.rule === kind);
        if(own.some((rule) => rule.exclude && rule.thisTable)) return false;
        const included = own.filter((rule) => !rule.exclude);
        return included.length === 0 || included.some((rule) => rule.thisTable);
    });
}

// Whether a role may export at all (`MRole.isCanExport` with no table), which is all an info window's
// Export asks.
export const canExport = async (authToken: string, roleId: number): Promise<boolean> =>
    (await queryModel(authToken, "ad_role", { filter: [`AD_Role_ID eq ${roleId}`], select: ["IsCanExport"] }))
        .records[0]?.values.IsCanExport === true;

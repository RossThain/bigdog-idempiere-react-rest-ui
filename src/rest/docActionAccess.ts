import {queryModel} from "./models";
import type {RecordValue} from "./types";

const idOf = (value: RecordValue): number | undefined =>
    typeof value === "object" && value !== null ? Number(value.id) : typeof value === "number" ? value : undefined;

// The roles whose document action access a role has: itself and the roles it includes, as
// `MRole.getIncludedRoles` gathers them.
const withIncluded = async (authToken: string, roleId: number): Promise<number[]> => {
    const roles = [roleId];
    for(let index = 0; index < roles.length && roles.length < 50; index++) {
        const { records } = await queryModel(authToken, "ad_role_included", {
            filter: [`AD_Role_ID eq ${roles[index]} and IsActive eq true`], select: ["Included_Role_ID"],
        });
        for(const record of records) {
            const included = idOf(record.values.Included_Role_ID);
            if(included !== undefined && !roles.includes(included)) roles.push(included);
        }
    }
    return roles;
}

// The document actions (AD_Ref_List values of reference 135) a role may run on a document type, with
// each one's description, as ZK's document action dialog shows under its list:
// `MRole.checkActionAccess` for a tenant role. A system master role's access by base type isn't
// covered. The descriptions are the base language's: `/reference` gives names only.
export const getRoleDocActions = async (authToken: string, roleId: number, docTypeId: number): Promise<Map<string, string>> => {
    const roles = await withIncluded(authToken, roleId);
    const { records } = await queryModel(authToken, "ad_document_action_access", {
        filter: [`AD_Role_ID in (${roles.join(",")}) and C_DocType_ID eq ${docTypeId} and IsActive eq true`],
        select: ["AD_Ref_List_ID"],
        top: 200,
    });
    const listIds = [...new Set(records.map((record) => idOf(record.values.AD_Ref_List_ID)).filter((id) => id !== undefined))];
    if(listIds.length === 0) return new Map();
    const { records: items } = await queryModel(authToken, "ad_ref_list", {
        filter: [`AD_Ref_List_ID in (${listIds.join(",")})`], select: ["Value", "Description"], top: listIds.length,
    });
    return new Map(items.map((item) => [String(item.values.Value), String(item.values.Description ?? "")]));
}

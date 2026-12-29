import type {Context} from "../../env/context";
import {getPrimarySchemaId} from "../../rest/accounts";
import {queryModel} from "../../rest/models";
import {lookupId} from "../../rest/raw";
import type {ModelRecord} from "../../rest/types";

// The schema of the organization logged in to, else the client's primary one. As `Login.loadPreferences`
// picks it, but one kept to a summary organization isn't followed down to the organizations under it.
export const pickSchema = (schemas: ModelRecord[], primaryId: number, organizationId: number | undefined): ModelRecord | undefined =>
    schemas.find((schema) => {
        const only = lookupId(schema.values.AD_OrgOnly_ID);
        return only && only === organizationId;
    }) ?? schemas.find((schema) => schema.id === primaryId);

// What `Login.loadPreferences` sets for accounting: the schema, its currency, whether it has aliases, and
// a "Y" for each of its elements, which is what shows a window's Project, Campaign, Activity... fields
// (`@$Element_PJ@=Y`). Empty when it can't be read: that mustn't stop the login.
export const accountingContext = async (authToken: string, clientId: number, organizationId: number | undefined): Promise<Context> => {
    try {
        const primaryId = await getPrimarySchemaId(authToken, clientId);
        if(!primaryId) return {};
        const { records } = await queryModel(authToken, "c_acctschema", { select: ["C_Currency_ID", "HasAlias", "AD_OrgOnly_ID"],
            filter: [`AD_Client_ID eq ${clientId}`], orderBy: ["C_AcctSchema_ID"] });
        const schema = pickSchema(records, primaryId, organizationId);
        if(!schema) return {};
        const elements = await queryModel(authToken, "c_acctschema_element", { select: ["ElementType"],
            filter: [`C_AcctSchema_ID eq ${schema.id} and IsActive eq true`] });
        const context: Context = {
            "$C_AcctSchema_ID": schema.id,
            "$C_Currency_ID": lookupId(schema.values.C_Currency_ID) ?? 0,
            "$HasAlias": schema.values.HasAlias === true ? "Y" : "N",
        };
        for(const { values } of elements.records) {
            if(typeof values.ElementType === "object" && values.ElementType) context[`$Element_${values.ElementType.id}`] = "Y";
        }
        return context;
    } catch {
        return {};
    }
}

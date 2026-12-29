import {queryModel} from "./models";

// A system configurator value (AD_SysConfig), as `MSysConfig.getValue(name, AD_Client_ID)`: the
// client's own over the system's. Undefined when it isn't set.
export const getSysConfigValue = async (authToken: string, name: string): Promise<string | undefined> => {
    const { records } = await queryModel(authToken, "ad_sysconfig", { select: ["Value"],
        filter: [`Name eq '${name}' and IsActive eq true`],
        orderBy: ["AD_Client_ID desc", "AD_Org_ID desc"], top: 1 });
    const value = records[0]?.values.Value;
    return typeof value === "string" ? value : undefined;
}

import {iRestConfig} from "idempiere-rest-client";
import {getSysConfigValue} from "./sysConfig";

// The header's logo as ZK shows it (ThemeManager.getSmallLogo): system config `ZK_LOGO_SMALL`, else
// `WEBUI_LOGOURL`; undefined when neither is set. Their values are ZK paths: `~./x` is a file in a
// ZK plugin, which the server serves at /webui/zkau/web/x; any other relative path is under /webui.
export const getHeaderLogoUrl = async (authToken: string): Promise<string | undefined> => {
    const value = await getSysConfigValue(authToken, "ZK_LOGO_SMALL")
        ?? await getSysConfigValue(authToken, "WEBUI_LOGOURL");
    if(!value) return undefined;
    if(/^[a-z]+:/i.test(value)) return value;
    const webui = `${iRestConfig.HOST_URL}/webui`;
    if(value.startsWith("~./")) return `${webui}/zkau/web/${value.slice(3)}`;
    return `${webui}/${value.replace(/^\/+/, "")}`;
}

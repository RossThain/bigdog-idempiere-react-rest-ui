import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {contextString, CTX} from "../../env/context";
import {getLookupInfoWindowId} from "../../rest/info";
import type {LookupSource} from "../../rest/lookups";

// One request per role and table: a window has many search fields over the same few tables.
const cache = new Map<string, Promise<number | undefined>>();

// The info window a search field opens (AD_InfoWindow_ID): undefined when its table has none the role
// may open, and the field then opens ZK's general search.
const lookupInfoWindow = (source: LookupSource): Promise<number | undefined> => {
    const roleId = contextString(useEnv.getState().context, CTX.roleId);
    const key = `${roleId}:${source.tableId}:${source.infoWindowId ?? ""}`;
    let request = cache.get(key);
    if(!request) {
        request = runEnvRequest((authToken) => getLookupInfoWindowId(authToken, source.tableId, source.infoWindowId));
        // A failed lookup is asked again next time, not remembered.
        request.catch(() => cache.delete(key));
        cache.set(key, request);
    }
    return request;
}

export default lookupInfoWindow;

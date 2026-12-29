import {useEffect} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import type {OpenEntry} from "../../registry/openers";
import {getTableId} from "../../rest/recordInfo";
import {permalinkTarget, withoutPermalink, type PermalinkTarget} from "./permalink";
import {zoomWith} from "./useZoom";

const openTarget = async (openEntry: OpenEntry, { tableId, tableName, recordId }: PermalinkTarget) => {
    const id = tableId ?? await runEnvRequest((authToken) => getTableId(authToken, tableName!));
    if(id !== undefined) await zoomWith(openEntry)({ tableId: id, recordId: () => recordId, isSOTrx: true, readIsSOTrx: true });
}

// Once logged in, opens the record the page's address links to, as ZK's `processParameters`, and takes
// the link out of the address, so reloading doesn't open it again.
const usePermalink = (openEntry: OpenEntry) => {
    useEffect(() => {
        const { pathname, search, hash } = window.location;
        const target = permalinkTarget(search);
        if(!target) return;
        window.history.replaceState(window.history.state, "", pathname + withoutPermalink(search) + hash);
        openTarget(openEntry, target).catch((error: unknown) => console.error("The link's record couldn't be opened", error));
    }, [openEntry]);
}

export default usePermalink;

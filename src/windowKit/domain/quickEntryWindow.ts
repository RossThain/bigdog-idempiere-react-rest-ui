import runEnvRequest from "../../env/runEnvRequest";
import {hasQuickEntry} from "../../rest/quickEntry";
import {getZoomWindow} from "../../rest/zoom";
import {cached} from "./cached";
import {accessibleWindows} from "./useZoom";

const windows = cached<number | undefined>();

// The window whose quick entry adds and changes a table's records: `ownWindowId` when given, else the
// table's window, or its purchase one. Undefined when the role can't open it, or it has no quick entry fields.
export const quickEntryWindow = (tableId: number, roleId: number, isSOTrx: boolean, ownWindowId?: number): Promise<number | undefined> =>
    windows(`${roleId}:${tableId}:${ownWindowId ?? ""}:${isSOTrx}`, async () => {
        const window = await runEnvRequest((authToken) => getZoomWindow(authToken, tableId, () => Promise.resolve(isSOTrx), ownWindowId));
        if(!window || !(await accessibleWindows(String(roleId))).has(window.windowId)) return undefined;
        return await runEnvRequest((authToken) => hasQuickEntry(authToken, window.windowId, tableId)) ? window.windowId : undefined;
    });

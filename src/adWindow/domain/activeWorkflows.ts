import type {OpenEntry} from "../../registry/openers";
import runEnvRequest from "../../env/runEnvRequest";
import {getWindowIdByName} from "../../rest/zoom";
import {MENU_ACTION} from "../../rest/types";
import {t} from "../../registry/translate";

// ZK's toolbar Active Workflows (AEnv.startWorkflowProcess): the Workflow Process window, found by
// its name as ZK finds it, showing the record's workflow processes. Undefined with no saved record
// or nothing to open windows in.
const activeWorkflows = (openEntry: OpenEntry | undefined, tableId: number, recordId: number | undefined,
                         onError: (text: string) => void) => {
    if(!openEntry || recordId === undefined) return undefined;
    return () => {
        const name = "Workflow Process";
        runEnvRequest((authToken) => getWindowIdByName(authToken, name))
            .then((windowId) => {
                if(windowId === undefined) return onError(t("There is no {0} window.", name));
                openEntry({ id: 0, name, action: MENU_ACTION.window, targetId: windowId, isSOTrx: true, children: [] },
                    undefined, { filter: `AD_Table_ID eq ${tableId} and Record_ID eq ${recordId}` });
            })
            .catch((error: unknown) => onError(String(error)));
    };
}

export default activeWorkflows;

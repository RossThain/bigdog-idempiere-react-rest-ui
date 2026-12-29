import type {OpenEntry} from "../../registry/openers";
import runEnvRequest from "../../env/runEnvRequest";
import {countModels} from "../../rest/models";
import {getWindowName} from "../../rest/zoom";
import {MENU_ACTION, type RecordValue, type TabDefinition} from "../../rest/types";
import type {IToolbarMenuItem} from "../../components/toolbar/IToolbarMenu";
import {newRequestValues, requestFilter, REQUESTS_WINDOW_ID} from "./recordRequests";
import {t} from "../../registry/translate";

// ZK's toolbar Requests (WRequest): a menu to start a new request about the record, or open its
// active requests, or all of them, in the Requests window, each with how many there are. Undefined
// when there is no saved record, or nothing to open windows in.
const requestsMenu = (openEntry: OpenEntry | undefined, tab: TabDefinition, recordId: number | undefined,
                      recordName: string, values: Record<string, RecordValue>) => {
    if(recordId === undefined || !openEntry) return undefined;
    return async (): Promise<IToolbarMenuItem[]> => {
        const filter = requestFilter(tab.tableId, tab.tableName, recordId);
        const [ name, active, closed ] = await runEnvRequest((authToken) => Promise.all([
            getWindowName(authToken, REQUESTS_WINDOW_ID),
            countModels(authToken, "R_Request", `(${filter}) and Processed eq false`),
            countModels(authToken, "R_Request", `(${filter}) and Processed eq true`),
        ]));
        const open = (options: Parameters<typeof openEntry>[2]) => () => openEntry({ id: 0, name,
            action: MENU_ACTION.window, targetId: REQUESTS_WINDOW_ID, isSOTrx: true, children: [] }, undefined, options);
        return [
            { key: "new", label: t("Create New Request"),
                onClick: open({ newRecord: true,
                    newValues: newRequestValues(tab.tableId, tab.tableName, recordId, recordName, values) }) },
            ...(active > 0 ? [{ key: "active", label: t("Show active Requests ({0})", active),
                onClick: open({ filter: `(${filter}) and Processed eq false` }) }] : []),
            ...(closed > 0 ? [{ key: "all", label: t("Show all Requests ({0})", active + closed), onClick: open({ filter }) }] : []),
        ];
    };
}

export default requestsMenu;

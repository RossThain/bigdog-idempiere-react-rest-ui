import type {OpenEntry} from "../../registry/openers";
import runEnvRequest from "../../env/runEnvRequest";
import {getZoomAcrossTargets} from "../../rest/zoomAcross";
import {MENU_ACTION} from "../../rest/types";
import type {IToolbarMenuItem} from "../../components/toolbar/IToolbarMenu";
import {t} from "../../registry/translate";

// ZK's toolbar Zoom Across (WZoomAcross): a menu of the windows with records pointing at the shown
// record, each with how many ("Sales Order (#3)"), opening it showing only those; or ZK's
// NoZoomTarget when there are none. Undefined with no saved record, no key column, or nothing to
// open windows in.
const zoomAcrossMenu = (openEntry: OpenEntry | undefined, keyColumn: string | undefined, recordId: number | undefined,
                        isSOTrx: boolean) => {
    if(!openEntry || !keyColumn || recordId === undefined) return undefined;
    return async (): Promise<IToolbarMenuItem[]> => {
        const targets = await runEnvRequest((authToken) => getZoomAcrossTargets(authToken, keyColumn, recordId));
        if(targets.length === 0) return [{ key: "none", label: t("No Zoom Target for this Record") }];
        return targets.map((target) => ({
            key: String(target.windowId),
            label: `${target.windowName} (#${target.count})`,
            onClick: () => openEntry({ id: 0, name: target.windowName, action: MENU_ACTION.window,
                targetId: target.windowId, isSOTrx, children: [] }, undefined, { filter: target.filter }),
        }));
    };
}

export default zoomAcrossMenu;

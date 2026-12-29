import {queryAllModels} from "./models";
import {lookupId} from "./raw";
import {runnableProcesses} from "./toolbarButtons";

// Whether an info window has a process (AD_InfoProcess) the role may run, as ZK's `MInfoWindow.getInfoProcess`.
export const hasInfoProcess = async (authToken: string, infoWindowId: number): Promise<boolean> => {
    const rows = await queryAllModels(authToken, "ad_infoprocess", { select: ["AD_Process_ID"],
        filter: [`AD_InfoWindow_ID eq ${infoWindowId}`], orderBy: ["AD_InfoProcess_ID"] });
    const ids = rows.flatMap(({ values }) => lookupId(values.AD_Process_ID) ?? []);
    return (await runnableProcesses(authToken, [...new Set(ids)])).size > 0;
}

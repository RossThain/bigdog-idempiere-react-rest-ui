import runEnvRequest from "../../env/runEnvRequest";
import {getRecordLock, setRecordLock} from "../../rest/recordAccess";
import type {IToolbarMenuItem} from "../../components/toolbar/IToolbarMenu";
import {t} from "../../registry/translate";

// ZK's toolbar Lock: locks the record for the user alone, or unlocks it, and opens its access by role.
// Undefined with no saved record. `lockedIcon` marks a locked one, as ZK shows its button pressed.
const lockMenu = (userId: number, tableId: number, recordId: number | undefined, lockedIcon: IToolbarMenuItem["icon"],
                  onMessage: (text: string) => void, openAccess: () => void) => {
    if(recordId === undefined) return undefined;
    return async (): Promise<IToolbarMenuItem[]> => {
        const locked = (await runEnvRequest((authToken) => getRecordLock(authToken, userId, tableId, recordId)))?.locked ?? false;
        return [
            { key: "lock", label: t("Private Record Lock"), title: locked ? t("Locked: unlock the record") : t("Lock the record"),
                icon: locked ? lockedIcon : undefined, onClick: () => {
                    runEnvRequest((authToken) => setRecordLock(authToken, userId, tableId, recordId, !locked))
                        .catch((error: unknown) => onMessage(String(error)));
                } },
            { key: "access", label: t("Record Access Dialog"), onClick: openAccess },
        ];
    };
}

export default lockMenu;

import {create} from "zustand";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {contextNumber, CTX} from "../../env/context";
import {getReferencedValues} from "../../rest/models";
import {
    addRecentItem,
    getRecentItems,
    getRecentItemsShown,
    getRecentRecord,
    type ChangedRecord,
    type RecentItem,
    type RecentItemOwner,
} from "../../rest/recentItems";
import {getAccessibleWindows} from "../../rest/zoom";
import {contextText} from "../../windowKit/domain/fieldValue";
import {titleReferences, windowTitle} from "./windowTitle";

export interface ShownRecentItem extends RecentItem {
    label: string;
}

interface RecentItemsStore {
    items?: ShownRecentItem[];
    error?: string;
    refresh: () => void;
}

const currentOwner = (): RecentItemOwner | undefined => {
    const { context } = useEnv.getState();
    const clientId = contextNumber(context, CTX.clientId);
    const userId = contextNumber(context, CTX.userId);
    return clientId === undefined || userId === undefined ? undefined : { clientId, userId };
}

// The item with its label, as ZK's `MRecentItem.getLabel`: the window's name, then its title logic
// or the record's document number, search key and name, or its id. Undefined when the record can't be read.
const labelled = async (authToken: string, item: RecentItem): Promise<ShownRecentItem | undefined> => {
    try {
        const record = await getRecentRecord(authToken, item);
        if(!record) return undefined;
        const references = item.titleLogic ? titleReferences(item.titleLogic) : [];
        const values = references.length === 0 ? record.values : { ...record.values,
            ...await getReferencedValues(authToken, item.tableName, item.recordId, references) };
        const title = windowTitle({ windowName: item.windowName, values, titleLogic: item.titleLogic,
            resolve: (name) => contextText(values[name]) });
        return { ...item, label: title === item.windowName ? `${title}: [${item.recordId}]` : title };
    } catch {
        return undefined;
    }
}

const readShown = async (authToken: string, owner: RecentItemOwner): Promise<ShownRecentItem[]> => {
    const [ max, items, windows ] = await Promise.all([
        getRecentItemsShown(authToken), getRecentItems(authToken, owner), getAccessibleWindows(authToken)]);
    const allowed = items.filter((item) => windows.has(item.windowId)).slice(0, Math.max(max, 0));
    return (await Promise.all(allowed.map((item) => labelled(authToken, item)))).flatMap((item) => item ?? []);
}

// Only the latest read counts.
let latest = 0;

// The user's recent items, for the gadget. Read again when a window of this UI saves a record; one
// changed elsewhere shows on Refresh, as REST doesn't pass on ZK's event.
const useRecentItems = create<RecentItemsStore>()((set) => ({
    refresh: () => {
        const owner = currentOwner();
        if(!owner) return;
        const mine = ++latest;
        runEnvRequest((authToken) => readShown(authToken, owner))
            .then((items) => { if(mine === latest) set({ items, error: undefined }); })
            .catch((e: unknown) => {
                if(mine !== latest) return;
                const shown = idempiere.restError(e);
                set({ error: shown.message || shown.title });
            });
    },
}));

// Adds a record a window saved. It is saved either way, so a failure here is only logged.
export const recordChanged = (changed: Omit<ChangedRecord, "roleId">) => {
    const owner = currentOwner();
    const roleId = contextNumber(useEnv.getState().context, CTX.roleId);
    if(!owner || roleId === undefined) return;
    runEnvRequest((authToken) => addRecentItem(authToken, owner, { ...changed, roleId }))
        .then(() => useRecentItems.getState().refresh())
        .catch((e: unknown) => console.warn("Recent item not saved", e));
}

export default useRecentItems;

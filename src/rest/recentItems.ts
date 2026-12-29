import {ACTIVE_OR_NOT, createRecord, deleteRecord, queryModel, readExpanded} from "./models";
import {lookupId, optionalString, type RawObject} from "./raw";
import {getSysConfigValue} from "./sysConfig";
import type {ModelRecord} from "./types";

// A user's recent items (AD_RecentItem): the records they last changed in a window. ZK's windows
// write them, not the server's save, so this UI's windows write their own.

export interface RecentItem {
    id: number;
    tableId: number;
    tableName: string;
    recordId: number;
    windowId: number;
    windowName: string;
    isSOTrx: boolean;
    titleLogic?: string;
}

// The user and client whose items they are.
export interface RecentItemOwner {
    clientId: number;
    userId: number;
}

export interface ChangedRecord {
    tableId: number;
    recordId: number;
    recordUid?: string;
    windowId: number;
    tabId: number;
    roleId: number;
}

const ownedBy = ({ clientId, userId }: RecentItemOwner) => `AD_User_ID eq ${userId} and AD_Client_ID eq ${clientId}`;

const limit = async (authToken: string, name: string, otherwise: number) => {
    const value = Number(await getSysConfigValue(authToken, name).catch(() => undefined) ?? otherwise);
    return Number.isFinite(value) ? value : otherwise;
}

// An item with no record id (a table with only a UUID) or no window can't be opened, so it is left out.
export const toRecentItem = (raw: RawObject): RecentItem | undefined => {
    const table = raw.AD_Table_ID as RawObject | undefined;
    const window = raw.AD_Window_ID as RawObject | undefined;
    if(typeof raw.Record_ID !== "number" || !table?.TableName || typeof window?.id !== "number") return undefined;
    return {
        id: raw.id as number,
        tableId: table.id as number,
        tableName: String(table.TableName),
        recordId: raw.Record_ID,
        windowId: window.id,
        windowName: String(window.Name ?? ""),
        isSOTrx: window.IsSOTrx !== false,
        titleLogic: optionalString(window.TitleLogic),
    };
}

// The user's items, the last changed first.
export const getRecentItems = async (authToken: string, owner: RecentItemOwner): Promise<RecentItem[]> => {
    const records = await readExpanded(authToken, "ad_recentitem", ["Record_ID", "AD_Table_ID", "AD_Window_ID"],
        "AD_Table_ID($select=TableName),AD_Window_ID($select=Name,TitleLogic,IsSOTrx)",
        `${ownedBy(owner)} and IsActive eq true`, "Updated desc,AD_RecentItem_ID desc");
    return records.flatMap((record) => toRecentItem(record) ?? []);
}

// How many the gadget shows (RecentItems_MaxShown).
export const getRecentItemsShown = (authToken: string) => limit(authToken, "RecentItems_MaxShown", 10);

// The record an item is for; undefined when it is gone or the role may not read it.
export const getRecentRecord = async (authToken: string, item: RecentItem): Promise<ModelRecord | undefined> => {
    const { records } = await queryModel(authToken, item.tableName.toLowerCase(),
        { filter: [`${item.tableName}_ID eq ${item.recordId} and ${ACTIVE_OR_NOT}`], top: 1 });
    return records[0];
}

// What to do for a changed record, given the user's items, the last changed first: nothing when it
// is already first, else it goes first in place of its older item, and those past the limit go.
export const recentItemChanges = (items: ModelRecord[], changed: Pick<ChangedRecord, "tableId" | "recordId">,
                                  max: number): { add: boolean; remove: number[] } => {
    const isChanged = (item: ModelRecord) =>
        lookupId(item.values.AD_Table_ID) === changed.tableId && item.values.Record_ID === changed.recordId;
    if(max <= 0 || (items[0] && isChanged(items[0]))) return { add: false, remove: [] };
    const others = items.filter((item) => !isChanged(item));
    return { add: true, remove: [...items.filter(isChanged), ...others.slice(max - 1)].map((item) => item.id) };
}

// Puts a changed record first in the user's items, as ZK's `MRecentItem.addModifiedField` and
// `touchUpdatedRecord`, keeping RecentItems_MaxSaved of them. An item is replaced, not updated:
// saving one with the same values leaves its Updated as it was.
export const addRecentItem = async (authToken: string, owner: RecentItemOwner, changed: ChangedRecord): Promise<void> => {
    const [ max, { records } ] = await Promise.all([
        limit(authToken, "RecentItems_MaxSaved", 50),
        queryModel(authToken, "ad_recentitem", { select: ["AD_Table_ID", "Record_ID"],
            filter: [`${ownedBy(owner)} and ${ACTIVE_OR_NOT}`], orderBy: ["Updated desc", "AD_RecentItem_ID desc"] }),
    ]);
    const { add, remove } = recentItemChanges(records, changed, max);
    if(!add) return;
    await createRecord(authToken, "ad_recentitem", {
        AD_Table_ID: changed.tableId, Record_ID: changed.recordId, Record_UU: changed.recordUid ?? null,
        AD_User_ID: owner.userId, AD_Role_ID: changed.roleId, AD_Window_ID: changed.windowId, AD_Tab_ID: changed.tabId,
    });
    await Promise.all(remove.map((id) => deleteRecord(authToken, "ad_recentitem", id)));
}

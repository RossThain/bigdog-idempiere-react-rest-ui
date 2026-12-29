import {useEffect, useState} from "react";
import {useOpenEntry, type OpenEntry} from "../../registry/openers";
import runEnvRequest from "../../env/runEnvRequest";
import {useContextValue} from "../../env/useEnv";
import {getAccessibleWindows, getRecordIsSOTrx, getTableWindows, getZoomWindow} from "../../rest/zoom";
import {DISPLAY_TYPE, MENU_ACTION, type FieldDefinition, type RecordValue} from "../../rest/types";
import {lookupSource} from "./lookups";

// What a zoom opens: a record of a table, by the key column's value.
export interface ZoomTarget {
    tableId: number;
    // The record's id, read from its values once the table's key column is known.
    recordId: (keyColumn: string) => number | undefined;
    // Chooses between the table's window and its purchase window, when it has one.
    isSOTrx: boolean;
    // Read the record's own IsSOTrx to choose, as ZK's lookup zoom does; `isSOTrx` when it has none.
    readIsSOTrx?: boolean;
    // A window to open in place of the table's own.
    windowId?: number;
    // Open the window at no record when there is no id, as ZK's zoom from an empty field.
    orNoRecord?: boolean;
}

// Zooms to a record, as ZK's `AEnv.zoom`: opens the table's window at it in a new tab. Resolves
// false when there is nothing to open (no window, no id, or no shell to open it in).
export const zoomWith = (openEntry: OpenEntry | undefined) =>
    async ({ tableId, recordId, isSOTrx, readIsSOTrx, windowId, orNoRecord }: ZoomTarget): Promise<boolean> => {
        if(!openEntry) return false;
        let chosenIsSOTrx = isSOTrx;
        const chooseIsSOTrx = async (tableName: string) => {
            const id = recordId(tableName + "_ID");
            const own = readIsSOTrx && id !== undefined
                ? await runEnvRequest((authToken) => getRecordIsSOTrx(authToken, tableName, id)) : undefined;
            chosenIsSOTrx = own ?? isSOTrx;
            return chosenIsSOTrx;
        };
        const window = await runEnvRequest((authToken) => getZoomWindow(authToken, tableId, chooseIsSOTrx, windowId));
        const id = window && recordId(window.keyColumn);
        if(!window || (id === undefined && !orNoRecord)) return false;
        openEntry({ id: 0, name: window.windowName, action: MENU_ACTION.window, targetId: window.windowId,
            isSOTrx: chosenIsSOTrx, children: [] }, id !== undefined ? { id, tableId, context: {} } : undefined);
        return true;
    };

const useZoom = () => zoomWith(useOpenEntry());

// The lookups a zoom opens the record of, as ZK's zoomable editors: tables, table directs and
// searches, locators and addresses.
export const isZoomable = (field: FieldDefinition) =>
    field.displayType === DISPLAY_TYPE.table || field.displayType === DISPLAY_TYPE.tableDir
    || field.displayType === DISPLAY_TYPE.search || field.displayType === DISPLAY_TYPE.locator
    || field.displayType === DISPLAY_TYPE.location;

// The tables of the fields that have an editor of their own in place of a lookup, by AD_Table_ID:
// C_Location, M_AttributeSetInstance and S_ResourceAssignment.
const EDITOR_TABLES: Partial<Record<number, number>> = {
    [DISPLAY_TYPE.location]: 162, [DISPLAY_TYPE.productAttribute]: 559, [DISPLAY_TYPE.assignment]: 485,
};

const zoomSource = async (field: FieldDefinition): Promise<{ tableId: number; zoomWindowId?: number } | undefined> => {
    const tableId = EDITOR_TABLES[field.displayType];
    return tableId === undefined ? lookupSource(field) : { tableId };
}

// The windows each role may open, read once per role while the app runs.
const accessible = new Map<string, Promise<Set<number>>>();
export const accessibleWindows = (roleId: string) => {
    let windows = accessible.get(roleId);
    if(!windows) {
        windows = runEnvRequest(getAccessibleWindows);
        windows.catch(() => accessible.delete(roleId));
        accessible.set(roleId, windows);
    }
    return windows;
}

// Whether a lookup field zooms, so its label is a link, as ZK's `WEditorPopupMenu` decides: its
// reference's window, or else its table's window or purchase window, is one the role may open.
// Whatever the field's value. Zoom conditions (AD_ZoomCondition) aren't read, as in `getZoomWindow`.
export const canZoom = async (field: FieldDefinition, roleId: string): Promise<boolean> => {
    if(!isZoomable(field) && EDITOR_TABLES[field.displayType] === undefined) return false;
    const source = await zoomSource(field);
    if(!source) return false;
    const windows = source.zoomWindowId !== undefined ? [source.zoomWindowId]
        : await runEnvRequest((authToken) => getTableWindows(authToken, source.tableId));
    const open = await accessibleWindows(roleId);
    return windows.some((id) => open.has(id));
}

// The columns of these fields whose label zooms, for the login role; none until known.
export const useZoomableColumns = (fields: FieldDefinition[]): Set<string> => {
    const roleId = String(useContextValue("#AD_Role_ID") ?? "");
    const [columns, setColumns] = useState<Set<string>>(() => new Set());
    useEffect(() => {
        let live = true;
        Promise.all(fields.filter(isZoomable).map((field) => canZoom(field, roleId).catch(() => false)
            .then((zooms) => zooms ? field.columnName : undefined)))
            .then((names) => { if(live) setColumns(new Set(names.filter((name) => name !== undefined))); });
        return () => { live = false; };
    }, [fields, roleId]);
    return columns;
}

// Zooms to the record a lookup field's value is, as ZK's `AEnv.actionZoom`: the lookup's table, in
// the reference's window when it names one. `isSOTrx` is the window's, for a record without its own.
// An empty field opens the window at no record, as ZK's does.
export const useLookupZoom = () => {
    const zoom = useZoom();
    return async (field: FieldDefinition, value: RecordValue, isSOTrx: boolean): Promise<boolean> => {
        const source = await zoomSource(field);
        if(!source) return false;
        const id = typeof value === "object" && value !== null ? Number(value.id) : undefined;
        return zoom({ tableId: source.tableId, recordId: () => id, isSOTrx, readIsSOTrx: id !== undefined,
            windowId: source.zoomWindowId, orNoRecord: true });
    };
}

export default useZoom;

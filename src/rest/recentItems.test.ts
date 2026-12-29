import {describe, expect, it} from "vitest";
import {recentItemChanges, toRecentItem} from "./recentItems";
import type {ModelRecord} from "./types";

const item = (id: number, tableId: number, recordId: number): ModelRecord =>
    ({ id, values: { AD_Table_ID: { id: tableId, identifier: "" }, Record_ID: recordId } });

describe("recentItemChanges", () => {
    const items = [item(1, 259, 100), item(2, 291, 100), item(3, 259, 101)];

    it("leaves a record that is already first", () => {
        expect(recentItemChanges(items, { tableId: 259, recordId: 100 }, 50)).toEqual({ add: false, remove: [] });
    });

    it("replaces a record's older item, not another table's with the same id", () => {
        expect(recentItemChanges(items, { tableId: 291, recordId: 100 }, 50)).toEqual({ add: true, remove: [2] });
    });

    it("keeps no more than the limit, the new one included", () => {
        expect(recentItemChanges(items, { tableId: 208, recordId: 7 }, 2)).toEqual({ add: true, remove: [2, 3] });
    });

    it("saves none when the limit is 0", () => {
        expect(recentItemChanges([], { tableId: 208, recordId: 7 }, 0)).toEqual({ add: false, remove: [] });
    });
});

describe("toRecentItem", () => {
    const raw = { id: 5, Record_ID: 100, AD_Table_ID: { id: 259, TableName: "C_Order" },
        AD_Window_ID: { id: 181, Name: "Purchase Order", IsSOTrx: false } };

    it("reads the table and window", () => {
        expect(toRecentItem(raw)).toEqual({ id: 5, tableId: 259, tableName: "C_Order", recordId: 100, windowId: 181,
            windowName: "Purchase Order", isSOTrx: false, titleLogic: undefined });
    });

    it("leaves out an item with no record id or window", () => {
        expect(toRecentItem({ ...raw, Record_ID: undefined })).toBeUndefined();
        expect(toRecentItem({ ...raw, AD_Window_ID: undefined })).toBeUndefined();
    });
});

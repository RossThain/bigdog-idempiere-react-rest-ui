import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import {zoomPath, zoomTab} from "./zoomPath";

describe("zoomTab", () => {
    it("lands on the first tab showing the table by its key", () => {
        expect(zoomTab(salesOrder(), 259)).toBe(0);
        expect(zoomTab(salesOrder(), 260)).toBe(1);
        // Order Tax has no single key.
        expect(zoomTab(salesOrder(), 314)).toBe(-1);
    });
});

describe("zoomPath", () => {
    it("walks up the link columns to the first tab", async () => {
        const reads: string[] = [];
        const path = await zoomPath(salesOrder(), 1, 2000, async (table, id, column) => {
            reads.push(`${table}/${id}.${column}`);
            return 1000;
        });
        expect(reads).toEqual(["C_OrderLine/2000.C_Order_ID"]);
        expect(path).toEqual([{ tabIndex: 0, id: 1000 }, { tabIndex: 1, id: 2000 }]);
    });

    it("gives up when a record has no parent", async () => {
        expect(await zoomPath(salesOrder(), 1, 2000, async () => undefined)).toBeUndefined();
    });

    it("needs no reads for the first tab", async () => {
        expect(await zoomPath(salesOrder(), 0, 1000, async () => { throw new Error("read"); }))
            .toEqual([{ tabIndex: 0, id: 1000 }]);
    });
});

import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import {gridFields} from "../../windowKit/domain/tabLayout";
import {quickFormTab} from "./quickFormTab";

describe("quickFormTab", () => {
    const lines = salesOrder().tabs.find((tab) => tab.tableName === "C_OrderLine")!;
    const marked = { ...lines, fields: lines.fields.map((field) =>
        ({ ...field, quickForm: ["QtyEntered", "M_Product_ID"].includes(field.columnName), displayedGrid: false })) };

    it("shows only the marked fields, in grid order, though the grid hides them", () => {
        const names = gridFields(quickFormTab(marked, false)!).map((field) => field.columnName);
        expect(names).toEqual(["M_Product_ID", "QtyEntered"]);
    });
    it("is none for a read-only tab or one with no marked field", () => {
        expect(quickFormTab(marked, true)).toBeUndefined();
        expect(quickFormTab({ ...marked, fields: marked.fields.map((field) => ({ ...field, quickForm: false })) }, false)).toBeUndefined();
    });
});

import {describe, expect, it} from "vitest";
import {sortChanges, toSortItems, type SortColumns} from "./sortTab";

const columns: SortColumns = { table: "ad_field", order: "SeqNo", orderName: "Sequence", shown: "IsDisplayed" };
const record = (id: number, name: string, seqNo: number, shown: boolean, client = 11) =>
    ({ id, values: { Name: name, SeqNo: seqNo, IsDisplayed: shown, AD_Client_ID: { id: client, identifier: "" } } });
const items = toSortItems([record(1, "B", 20, true), record(2, "A", 10, true), record(3, "C", 0, false), record(4, "D", 30, true, 0)], columns, ["Name"], 11);

describe("sort tab", () => {
    it("lists the records in their order, those of another client locked", () => {
        expect(items.map((item) => [item.name, item.shown, item.locked])).toEqual([["C", false, false], ["A", true, false], ["B", true, false], ["D", true, true]]);
    });
    it("changes only the records whose place changed", () => {
        expect(sortChanges({ columns, items }, [2, 3])).toEqual([
            { id: 3, values: { SeqNo: 20, IsDisplayed: true } },
            { id: 1, values: { SeqNo: 0, IsDisplayed: false } },
        ]);
    });
    it("goes by the number where there is no yes or no column", () => {
        const bySeqNo = { ...columns, shown: undefined };
        expect(toSortItems([record(1, "A", 0, true), record(2, "B", 10, false)], bySeqNo, ["Name"], 11).map((item) => item.shown)).toEqual([false, true]);
    });
});

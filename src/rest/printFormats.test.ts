import {expect, it} from "vitest";
import {printFormatChanges, printFormatChoices, type PrintFormatItem} from "./printFormats";

const item = (id: number, over: Partial<PrintFormatItem> = {}): PrintFormatItem =>
    ({ id, name: `Item ${id}`, printed: false, seqNo: 0, ordered: false, sortNo: 0, descending: false, ...over });
const items = [item(1, { printed: true, seqNo: 20 }), item(2, { printed: true, seqNo: 10, ordered: true, sortNo: 10 }), item(3)];

it("reads the choices in their order", () => {
    expect(printFormatChoices(items)).toEqual({ printed: [2, 1], ordered: [2], descending: [] });
});

it("saves only what changed", () => {
    expect(printFormatChanges(items, { printed: [2, 1], ordered: [2], descending: [] })).toEqual([]);
    expect(printFormatChanges(items, { printed: [2, 1], ordered: [3, 2], descending: [3] })).toEqual([
        { id: 2, values: { SortNo: 20 } },
        { id: 3, values: { IsOrderBy: true, SortNo: 10, IsDesc: true } },
    ]);
});

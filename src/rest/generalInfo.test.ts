import {describe, expect, it} from "vitest";
import {generalColumns, generalCriteria, generalFilter} from "./generalInfo";
import {DISPLAY_TYPE, type RecordValue} from "./types";

// C_CashPlanLine's columns, as the dictionary has them.
const column = (id: number, name: string, type: number, more: Record<string, RecordValue> = {}) =>
    ({ id, values: { ColumnName: name, AD_Reference_ID: { id: type, identifier: "" }, ...more } });

const columns = [
    column(1, "C_CashPlanLine_ID", DISPLAY_TYPE.id, { IsKey: true }),
    column(2, "Description", DISPLAY_TYPE.text, { IsSelectionColumn: true }),
    column(3, "Name", DISPLAY_TYPE.string, { IsSelectionColumn: true }),
    column(4, "DateTrx", DISPLAY_TYPE.date, { IsIdentifier: true, SeqNo: 3 }),
    column(5, "C_CashPlan_ID", DISPLAY_TYPE.search, { IsIdentifier: true, IsParent: true, SeqNo: 1 }),
    column(6, "Line", DISPLAY_TYPE.integer, { IsIdentifier: true, SeqNo: 2 }),
    column(7, "LineTotalAmt", DISPLAY_TYPE.amount),
    column(8, "Processing", DISPLAY_TYPE.button, { IsSelectionColumn: true }),
];
const names = (found: { values: Record<string, RecordValue> }[]) => found.map(({ values }) => values.ColumnName);

describe("generalCriteria", () => {
    it("searches by the text columns a window shows, selection columns by type", () => {
        expect(names(generalCriteria(columns, new Set([2, 3, 4])))).toEqual(["Name", "Description"]);
        expect(names(generalCriteria(columns, new Set([2])))).toEqual(["Description"]);
    });

    it("puts identifiers first, takes four, and leaves out virtual columns", () => {
        const texts = [..."abcde"].map((name, index) => column(index + 1, name, DISPLAY_TYPE.string));
        const found = generalCriteria([...texts, column(9, "Value", DISPLAY_TYPE.text, { IsIdentifier: true }),
            column(10, "Virtual", DISPLAY_TYPE.string, { IsIdentifier: true, ColumnSQL: "(SELECT 1)" })], undefined);
        expect(names(found)).toEqual(["Value", "a", "b", "c"]);
    });
});

describe("generalColumns", () => {
    it("shows what finds or names a record, not its key or a button", () => {
        expect(names(generalColumns(columns, undefined))).toEqual(["Name", "Description", "C_CashPlan_ID", "Line", "DateTrx"]);
    });

    it("shows only what its tab does", () => {
        expect(names(generalColumns(columns, new Set([3, 6])))).toEqual(["Name", "Line"]);
    });
});

describe("generalFilter", () => {
    it("matches each criterion from its start, ignoring case", () => {
        expect(generalFilter({ Name: "Rent", Description: "O'Neil", Value: " " }))
            .toBe("startswith(tolower(Name),'rent') and startswith(tolower(Description),'o_neil')");
        expect(generalFilter({})).toBe("");
    });
});

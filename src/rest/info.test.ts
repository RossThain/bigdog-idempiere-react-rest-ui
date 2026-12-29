import {describe, expect, it} from "vitest";
import {fullOrder, toInfoDefinition} from "./info";

const column = (ColumnName: string, SelectClause: string, IsDisplayed = true, SeqNo = 10) =>
    ({ id: SeqNo, ColumnName, Name: ColumnName, SelectClause, IsDisplayed, SeqNo });
const columns = [column("Value", "bp.Value", true, 10), column("Total", "a-b AS Total", true, 20), column("Name", "bp.Name", true, 30), column("Hidden", "bp.X", false, 40)];
const definition = (OrderByClause?: string) => toInfoDefinition({ id: 1, slug: "x", Name: "X", OrderByClause }, columns);

describe("fullOrder", () => {
    it("keeps the info window's own order, then every other shown column", () => {
        expect(fullOrder(definition("bp.Name DESC, a-b"), { criteria: {} })).toEqual(["Name desc", "Total", "Value"]);
    });

    it("puts the user's sort first", () => {
        expect(fullOrder(definition("bp.Name"), { criteria: {}, sortColumn: "Total", descending: true })).toEqual(["Total desc", "Value", "Name"]);
    });

    it("stops at an order the server can't be asked for", () => {
        expect(fullOrder(definition("bp.Value, bp.X, bp.Name"), { criteria: {} })).toEqual(["Value", "Total", "Name"]);
        expect(fullOrder(definition(), { criteria: {} })).toEqual(["Value", "Total", "Name"]);
    });
});

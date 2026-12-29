import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import {advancedFilter, newRow, operatorsFor, type AdvancedRow} from "./findAdvanced";

const fields = salesOrder().tabs[0].fields;
const field = (name: string) => fields.find((candidate) => candidate.columnName === name)!;
const row = (changes: Partial<AdvancedRow>): AdvancedRow => ({ ...newRow(), ...changes });

describe("operatorsFor", () => {
    it("offers ZK's operators for the field's kind", () => {
        expect(operatorsFor(field("DocumentNo"))).toContain("ilike");
        expect(operatorsFor(field("GrandTotal"))).not.toContain("like");
        expect(operatorsFor(field("C_BPartner_ID"))).toEqual(["eq", "neq", "null", "notNull"]);
    });
});

describe("advancedFilter", () => {
    it("joins the rows by AND or OR, grouped by their brackets", () => {
        expect(advancedFilter(fields, [
            row({ open: 1, column: "DocumentNo", operator: "eq", value: "100" }),
            row({ andOr: "or", column: "C_BPartner_ID", operator: "eq", value: "118", choice: { id: 118, identifier: "Joe" }, close: 1 }),
            row({ column: "GrandTotal", operator: "between", value: "10", to: "20" }),
        ], "en-GB")).toEqual({ filter:
            "(DocumentNo eq '100' or C_BPartner_ID eq 118) and (GrandTotal ge 10 and GrandTotal le 20)" });
    });

    it("writes null, like and not like as the REST filter can", () => {
        expect(advancedFilter(fields, [
            row({ column: "Description", operator: "null" }),
            row({ column: "DocumentNo", operator: "ilike", value: "Ab" }),
            row({ column: "DocumentNo", operator: "notLike", value: "9" }),
        ]).filter).toBe("Description eq null and startswith(tolower(DocumentNo),'ab') and not startswith(DocumentNo,'9')");
    });

    it("takes a day as the whole day", () => {
        expect(advancedFilter(fields, [row({ column: "DateOrdered", operator: "le", value: "2026-11-30" })]).filter)
            .toBe("DateOrdered lt '2026-12-01'");
    });

    it("leaves out rows with no field or no value, and refuses brackets that don't pair up", () => {
        expect(advancedFilter(fields, [row({}), row({ column: "DocumentNo", value: "" })])).toEqual({ filter: undefined });
        expect(advancedFilter(fields, [row({ open: 1, column: "DocumentNo", value: "1" })]).error).toBeDefined();
    });
});

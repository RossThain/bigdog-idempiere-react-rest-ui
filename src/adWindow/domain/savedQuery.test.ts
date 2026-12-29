import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import {newRow, type AdvancedRow} from "./findAdvanced";
import {advancedCode, lookupCode, parseQuery, withHistory} from "./savedQuery";

const fields = salesOrder().tabs[0].fields;
const row = (changes: Partial<AdvancedRow>): AdvancedRow => ({ ...newRow(), ...changes });
const UU = "17975188-da39-4d15-aa68-190c99e971c3";

// What the rows hold, without their keys.
const held = (rows: AdvancedRow[]) => rows.map((read) => {
    const copy: Partial<AdvancedRow> = { ...read };
    delete copy.key;
    return copy;
});

describe("parseQuery", () => {
    it("reads ZK's code as rows, with its History", () => {
        const parsed = parseQuery(
            `DocumentNo<^> LIKE <^>%405%<^><^>AND<^>(<^><^>${UU}<~>`
            + `C_BPartner_ID<^>=<^>118<^><^>OR<^><^>)<^>${UU}<~>`
            + "DateOrdered<^> BETWEEN <^>2026-12-01 00:00:00.0<^>2026-12-31 00:00:00.0<^>AND<^><^><^><~><#>Month",
            fields, UU);
        if(parsed.error !== undefined) throw new Error(parsed.error);
        expect(parsed.history).toBe("Month");
        expect(held(parsed.rows)).toEqual([
            { andOr: "and", open: 1, column: "DocumentNo", operator: "like", value: "%405%", to: "", close: 0 },
            { andOr: "or", open: 0, column: "C_BPartner_ID", operator: "eq", value: "118", to: "",
                choice: { id: 118, identifier: "118" }, close: 1 },
            { andOr: "and", open: 0, column: "DateOrdered", operator: "between", value: "2026-12-01", to: "2026-12-31", close: 0 },
        ]);
    });

    it("refuses what can't be searched here", () => {
        expect(parseQuery("@SQL=C_Order.IsSOTrx='Y'", fields).error).toBeDefined();
        expect(parseQuery("DocumentNo<^>=<^>1<^><^>AND NOT<^><^><^>", fields).error).toBeDefined();
        expect(parseQuery("DocumentNo<^>=<^>1<^><^>AND<^><^><^>other-tab", fields, UU).error).toBeDefined();
        expect(parseQuery("NoSuchColumn<^>=<^>1<^><^><^><^><^>", fields).error).toBeDefined();
    });
});

describe("advancedCode", () => {
    it("writes the rows as ZK does, and reads back the same", () => {
        const rows = [
            row({ open: 1, column: "DocumentNo", operator: "eq", value: "100" }),
            row({ andOr: "or", column: "C_BPartner_ID", operator: "eq", value: "118", choice: { id: 118, identifier: "Joe" }, close: 1 }),
            row({ column: "DateOrdered", operator: "ge", value: "2026-12-01" }),
            row({ column: "Description", operator: "null" }),
            row({ column: "DocumentNo", value: "" }),
        ];
        const code = advancedCode(fields, rows, "Week", UU);
        expect(code).toBe(
            `DocumentNo<^>=<^>100<^><^>AND<^>(<^><^>${UU}<~>`
            + `C_BPartner_ID<^>=<^>118<^><^>OR<^><^>)<^>${UU}<~>`
            + `DateOrdered<^>>=<^>2026-12-01 00:00:00.0<^><^>AND<^><^><^>${UU}<~>`
            + `Description<^> IS NULL <^><^><^>AND<^><^><^>${UU}<~><#>Week`);
        const parsed = parseQuery(code, fields, UU);
        if(parsed.error !== undefined) throw new Error(parsed.error);
        expect(parsed.rows.map((read) => [read.column, read.operator, read.value])).toEqual([
            ["DocumentNo", "eq", "100"], ["C_BPartner_ID", "eq", "118"], ["DateOrdered", "ge", "2026-12-01"], ["Description", "null", ""],
        ]);
    });

    it("adds the % a LIKE here always means", () => {
        expect(advancedCode(fields, [row({ column: "DocumentNo", operator: "ilike", value: "ab" })], ""))
            .toBe("DocumentNo<^> ILIKE <^>ab%<^><^>AND<^><^><^>");
    });
});

describe("lookupCode", () => {
    it("writes the Lookup Record fields as ZK's simple save", () => {
        expect(lookupCode(fields, {
            DocumentNo: { from: "ab" },
            C_BPartner_ID: { from: "118", choice: { id: 118, identifier: "Joe" } },
            DateOrdered: { from: "2026-12-01", to: "2026-12-31" },
        }, "")).toBe(
            "DocumentNo<^> ILIKE <^>AB%<^><^>AND<^><^><^><~>"
            + "C_BPartner_ID<^>=<^>118<^><^>AND<^><^><^><~>"
            + "DateOrdered<^> BETWEEN <^>2026-12-01 00:00:00.0<^>2026-12-31 00:00:00.0<^>AND<^><^><^>");
    });
});

describe("withHistory", () => {
    const now = new Date("2026-12-18T12:00:00Z");

    it("adds records created since the range's start", () => {
        expect(withHistory("DocumentNo eq '1'", "Week", now)).toBe("(DocumentNo eq '1') and Created ge '2026-12-11T12:00:00.000Z'");
        expect(withHistory(undefined, "Day", now)).toBe("Created ge '2026-12-17T12:00:00.000Z'");
    });

    it("leaves the filter as it is for none and for All", () => {
        expect(withHistory("DocumentNo eq '1'", "", now)).toBe("DocumentNo eq '1'");
        expect(withHistory("DocumentNo eq '1'", "All", now)).toBe("DocumentNo eq '1'");
    });
});

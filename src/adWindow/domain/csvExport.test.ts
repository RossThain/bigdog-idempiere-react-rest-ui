import {describe, expect, it} from "vitest";
import {businessPartner, salesOrder} from "../../../fixtures/windows";
import {exportColumn} from "../../rest/exportReferences";
import {DISPLAY_TYPE, type FieldDefinition} from "../../rest/types";
import {csvColumns, csvFields, csvRows, csvValue, toCsv} from "./csvExport";

const field = (displayType: number) => ({ displayType }) as FieldDefinition;

describe("csvFields", () => {
    it("takes the grid's editable fields in grid order, without the client or buttons", () => {
        const fields = csvFields(salesOrder().tabs[0]);
        const names = fields.map((candidate) => candidate.columnName);
        expect(names).toContain("C_BPartner_ID");
        expect(names).not.toContain("AD_Client_ID");
        expect(names).not.toContain("DocAction");
        expect(fields.map((candidate) => candidate.seqNoGrid)).toEqual(fields.map((candidate) => candidate.seqNoGrid).sort((a, b) => a - b));
    });
    it("keeps a detail tab's link to its parent, read-only, when the tab shows it", () => {
        const lines = salesOrder().tabs.find((tab) => tab.tableName === "C_OrderLine")!;
        const link = { ...lines.fields.find((candidate) => candidate.columnName === "C_Order_ID")!, readOnly: true };
        expect(csvFields({ ...lines, fields: [{ ...link, displayed: true }] })).toHaveLength(1);
        // Not shown at all, it is left out, as ZK leaves it.
        expect(csvFields({ ...lines, fields: [{ ...link, displayed: false, displayedGrid: false }] })).toHaveLength(0);
    });
});

describe("csvColumns", () => {
    it("names lookups by their table's column, and a detail tab's columns by its table", () => {
        const tab = salesOrder().tabs[0];
        const partner = tab.fields.find((candidate) => candidate.columnName === "C_BPartner_ID")!;
        const references = new Map([[partner.id, { tableName: "C_BPartner", column: "Value" }]]);
        expect(csvColumns(tab, false, references, []).map((column) => column.header)).toContain("C_BPartner_ID[Value]");
        expect(csvColumns(tab, true, references, []).map((column) => column.header)).toContain("C_Order>C_BPartner_ID[Value]");
    });
    it("writes a location as its own columns, last", () => {
        const tab = businessPartner().tabs.find((candidate) => candidate.tableName === "C_BPartner_Location")!;
        const city = { ...field(DISPLAY_TYPE.string), id: -1, columnName: "City" };
        const headers = csvColumns(tab, true, new Map(), [city]).map((column) => column.header);
        expect(headers.at(-1)).toBe("C_BPartner_Location>C_Location>City");
        expect(headers).not.toContain("C_BPartner_Location>C_Location_ID");
    });
});

describe("exportColumn", () => {
    it("prefers Value, but not for organizations and users", () => {
        expect(exportColumn("C_BPartner_ID", "C_BPartner", () => true)).toBe("Value");
        expect(exportColumn("AD_User_ID", "AD_User", () => true)).toBe("Name");
        expect(exportColumn("C_Order_ID", "C_Order", (name) => name === "DocumentNo")).toBe("DocumentNo");
        expect(exportColumn("AD_Language", "AD_Language", () => true)).toBeUndefined();
    });
});

describe("csvValue", () => {
    it("writes values as the import reads them", () => {
        expect(csvValue(field(DISPLAY_TYPE.yesNo), false)).toBe("N");
        expect(csvValue(field(DISPLAY_TYPE.amount), 1234.5, "en-GB")).toBe("1234.50");
        expect(csvValue(field(DISPLAY_TYPE.date), "2026-12-18")).toBe("2026-12-18");
        expect(csvValue(field(DISPLAY_TYPE.dateTime), "2026-12-18T09:05:03")).toBe("2026-12-18 09:05:03");
        expect(csvValue(field(DISPLAY_TYPE.list), { id: "DR", identifier: "Drafted" })).toBe("DR");
        expect(csvValue(field(DISPLAY_TYPE.payment), { id: "P", identifier: "On Credit" })).toBe("On Credit");
        expect(csvValue(field(DISPLAY_TYPE.string), null)).toBe("");
    });
    it("stops text being run as a formula", () => {
        expect(csvValue(field(DISPLAY_TYPE.string), "=1+1")).toBe(" =1+1");
    });
});

describe("rows", () => {
    it("puts detail tabs' lines side by side, the record's values on the first only", () => {
        expect(csvRows(["A"], [{ width: 1, lines: [["1"], ["2"]] }, { width: 2, lines: [["x", "y"]] }]))
            .toEqual([["A", "1", "x", "y"], ["", "2", "", ""]]);
        expect(csvRows(["A"], [{ width: 2, lines: [] }])).toEqual([["A", "", ""]]);
    });
    it("quotes commas, quotes and line breaks", () => {
        expect(toCsv([["a,b", 'c"d', "e\nf", "g"]])).toBe('"a,b","c""d","e\nf",g\r\n');
    });
});

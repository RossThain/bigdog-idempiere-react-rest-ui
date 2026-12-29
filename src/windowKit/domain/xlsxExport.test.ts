import {strFromU8, unzipSync} from "fflate";
import {describe, expect, it} from "vitest";
import {DISPLAY_TYPE, type FieldDefinition} from "../../rest/types";
import {excelDate, toXlsx} from "./xlsxExport";

const field = (columnName: string, displayType: number) => ({ columnName, name: columnName, displayType }) as FieldDefinition;

describe("excelDate", () => {
    it("counts days from 30 Dec 1899, whatever the time zone", () => {
        expect(excelDate("1900-03-01", false)).toBe(61);
        expect(excelDate("2026-01-01", false)).toBe(46023);
        expect(excelDate("2026-01-01T12:00:00", true)).toBe(46023.5);
    });
});

describe("toXlsx", () => {
    it("writes numbers as numbers and lookups by name, escaped", () => {
        const file = unzipSync(toXlsx("A/B", [field("Qty", DISPLAY_TYPE.quantity), field("Partner", DISPLAY_TYPE.search)],
            [{ id: 1, values: { Qty: 2.5, Partner: { id: 7, identifier: "Smith & Co" } } }]));
        const sheet = strFromU8(file["xl/worksheets/sheet1.xml"]);
        expect(sheet).toContain("<v>2.5</v>");
        expect(sheet).toContain("Smith &amp; Co");
        expect(strFromU8(file["xl/workbook.xml"])).toContain('name="A B"');
    });
});

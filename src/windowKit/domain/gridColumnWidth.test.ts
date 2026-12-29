import {describe, expect, it} from "vitest";
import {DISPLAY_TYPE, type FieldDefinition} from "../../rest/types";
import {gridColumnWidth} from "./gridColumnWidth";

const field = (name: string, displayType: number, extra: Partial<FieldDefinition> = {}) =>
    ({ name, displayType, columnName: name.replace(/ /g, ""), ...extra }) as FieldDefinition;

describe("gridColumnWidth", () => {
    it("gives a lookup more room than a number, as ZK", () => {
        expect(gridColumnWidth(field("UOM", DISPLAY_TYPE.tableDir), 3)).toBe(160);
        expect(gridColumnWidth(field("Quantity", DISPLAY_TYPE.quantity), 2)).toBe(120);
    });

    it("sizes a text column by its display length, between 100 and 300px", () => {
        expect(gridColumnWidth(field("Description", DISPLAY_TYPE.string, { displayLength: 20 }), 1)).toBe(160);
        expect(gridColumnWidth(field("Note", DISPLAY_TYPE.text, { displayLength: 60 }), 1)).toBe(300);
        expect(gridColumnWidth(field("Code", DISPLAY_TYPE.string, { displayLength: 5 }), 1)).toBe(100);
    });

    it("widens a column for a long heading, past 300px only when sized to content", () => {
        const heading = "Ordered Quantity In Stock";
        expect(gridColumnWidth(field(heading, DISPLAY_TYPE.quantity), 1)).toBe((heading.length + 2) * 8);
        expect(gridColumnWidth(field(heading, DISPLAY_TYPE.quantity), 0)).toBe(216);
    });

    it("keeps Line and Yes/No columns narrow", () => {
        expect(gridColumnWidth(field("Line No", DISPLAY_TYPE.integer, { columnName: "Line" }), 0)).toBe(60);
        expect(gridColumnWidth(field("Line No", DISPLAY_TYPE.integer, { columnName: "Line" }), 1)).toBe(72);
        expect(gridColumnWidth(field("Active", DISPLAY_TYPE.yesNo), 0)).toBe(64);
        expect(gridColumnWidth(field("Active", DISPLAY_TYPE.yesNo), 2)).toBe(64);
    });
});

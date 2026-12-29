import {describe, expect, it} from "vitest";
import type {Attribute, AttributeSet, AttributeSetInstance} from "../../rest/attributeSets";
import {DISPLAY_TYPE, type RecordValue} from "../../rest/types";
import {attributeColumns, attributeValue, describeInstance, missingAttributes, storedAttribute} from "./attributes";

const attribute = (id: number, type: Attribute["type"], more: Partial<Attribute> = {}): Attribute =>
    ({ id, name: "A" + id, type, instance: true, mandatory: false, choices: [{ id: 7, name: "Red" }, { id: 8, name: "Blue" }], ...more });

const set = (more: Partial<AttributeSet>): AttributeSet => ({ id: 1, instance: true, lot: false, lotMandatory: false, serNo: false,
    serNoMandatory: false, guaranteeDate: false, guaranteeDateMandatory: false, guaranteeDays: 0, lotStart: "«", lotEnd: "»",
    serNoStart: "#", serNoEnd: "", attributes: [], ...more });

const instance = (more: Partial<AttributeSetInstance> = {}): AttributeSetInstance =>
    ({ id: 0, attributeSetId: 1, description: "", lot: "", serNo: "", values: [], ...more });

describe("storedAttribute", () => {
    const cases: [string, Attribute, RecordValue, object][] = [
        ["a list's value", attribute(1, "L"), { id: 7, identifier: "Red" }, { choiceId: 7, value: "Red" }],
        ["several values", attribute(1, "C"), "7,8", { choiceIds: "7,8", value: "Red, Blue" }],
        ["a number, without trailing zeros", attribute(1, "N"), 5.5, { number: 5.5, value: "5.5" }],
        ["a date", attribute(1, "D"), "2026-12-22", { date: "2026-12-22", value: "2026-12-22" }],
        ["a referenced record", attribute(1, "R", { referenceId: DISPLAY_TYPE.search }), { id: 12, identifier: "Bob" }, { number: 12, value: "Bob" }],
        ["a referenced list", attribute(1, "R", { referenceId: DISPLAY_TYPE.list }), { id: "CO", identifier: "Completed" }, { value: "CO" }],
        ["a yes/no", attribute(1, "R", { referenceId: DISPLAY_TYPE.yesNo }), true, { value: "Y" }],
        ["a date and time", attribute(1, "R", { referenceId: DISPLAY_TYPE.dateTime }), "2026-12-22T09:05:00", { date: "2026-12-22", value: "2026-12-22 09:05:00" }],
        ["a text", attribute(1, "S"), "x", { value: "x" }],
    ];
    it.each(cases)("stores %s, and reads it back", (_, kind, value, stored) => {
        const written = storedAttribute(kind, value);
        expect(written).toEqual({ attributeId: 1, ...stored });
        const read = attributeValue(kind, written);
        // A list's name is read by its own editor.
        expect(typeof read === "object" ? read?.id : read).toEqual(typeof value === "object" ? value?.id : value);
    });

    it("clears every column of an emptied value", () => {
        expect(attributeColumns({ ...storedAttribute(attribute(1, "L"), null), uid: "u" })).toEqual({ uid: "u", M_Attribute_ID: 1, Value: null,
            ValueNumber: null, ValueDate: null, M_AttributeValue_ID: 0, ValueMultipleSelection: null });
    });
});

describe("describeInstance", () => {
    it("joins the values, serial number, lot and date, then the product's attributes", () => {
        const all = set({ lot: true, serNo: true, guaranteeDate: true, attributes: [attribute(1, "S"), attribute(2, "S"), attribute(3, "L", { instance: false })] });
        expect(describeInstance(all, instance({ lot: "L1", serNo: "S1", guaranteeDate: "2026-12-22",
            values: [{ attributeId: 3, value: "Red" }, { attributeId: 1, value: "x" }, { attributeId: 2 }] }), "en-GB")).toBe("x_#S1_«L1»_22/12/2026_Red");
    });
});

describe("missingAttributes", () => {
    it("names the mandatory parts left empty, without the lot in the product window", () => {
        const strict = set({ lot: true, lotMandatory: true });
        const attributes = [attribute(1, "S", { mandatory: true }), attribute(2, "N", { mandatory: true })];
        expect(missingAttributes(strict, attributes, instance(), { 2: 0 }, false)).toEqual(["Lot No", "A1"]);
        expect(missingAttributes(strict, attributes, instance(), { 1: "x", 2: 0 }, true)).toEqual([]);
    });
});

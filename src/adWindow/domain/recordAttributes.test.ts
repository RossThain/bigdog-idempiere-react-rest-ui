import {describe, expect, it} from "vitest";
import type {Attribute} from "../../rest/attributeSets";
import {DISPLAY_TYPE} from "../../rest/types";
import {recordAttributeColumns} from "./recordAttributes";

const attribute = (type: Attribute["type"], referenceId?: number): Attribute =>
    ({ id: 1, name: "A", type, instance: true, mandatory: false, referenceId, choices: [] });

describe("recordAttributeColumns", () => {
    it("keeps each kind of value in its own column only, as ZK", () => {
        expect(recordAttributeColumns(attribute("N"), 0)).toEqual({ ValueNumber: 0 });
        expect(recordAttributeColumns(attribute("D"), "2026-12-22")).toEqual({ ValueDate: "2026-12-22" });
        expect(recordAttributeColumns(attribute("L"), { id: 7, identifier: "Red" })).toEqual({ M_AttributeValue_ID: 7 });
        expect(recordAttributeColumns(attribute("R", DISPLAY_TYPE.search), { id: 12, identifier: "Bob" })).toEqual({ ValueNumber: 12 });
        expect(recordAttributeColumns(attribute("R", DISPLAY_TYPE.yesNo), false)).toEqual({ Value: "N" });
        expect(recordAttributeColumns(attribute("S"), "x")).toEqual({ Value: "x" });
    });

    it("has no row for no value", () => {
        expect(recordAttributeColumns(attribute("S"), "")).toBeUndefined();
        expect(recordAttributeColumns(attribute("R", DISPLAY_TYPE.yesNo), null)).toBeUndefined();
    });
});

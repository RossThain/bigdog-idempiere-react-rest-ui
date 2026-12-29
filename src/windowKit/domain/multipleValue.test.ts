import {describe, expect, it} from "vitest";
import {DISPLAY_TYPE} from "../../rest/types";
import {chosenOf, isMultiple, singleField, withChoices} from "./multipleValue";
import plainField from "./plainField";

const JOE = { id: "118", identifier: "Joe Block" };
const TREE = { id: 114, identifier: "Tree Farm, Inc." };

describe("a field with several choices", () => {
    it("is chosen from as a list, table or search", () => {
        const field = plainField(1, "C_BPartner_ID", "Partner", DISPLAY_TYPE.chosenMultipleSelectionTable);
        expect(isMultiple(field)).toBe(true);
        expect(singleField(field).displayType).toBe(DISPLAY_TYPE.tableDir);
        expect(singleField({ ...field, referenceValueId: 138 }).displayType).toBe(DISPLAY_TYPE.table);
        expect(isMultiple(singleField(field))).toBe(false);
    });

    it("adds choices once, and is empty with none", () => {
        const value = withChoices([JOE], [TREE, { id: 118, identifier: "Joe Block" }, null]);
        expect(value).toEqual({ id: "118,114", identifier: "Joe Block, Tree Farm, Inc.", selections: [JOE, TREE] });
        expect(chosenOf(value)).toEqual([JOE, TREE]);
        expect(withChoices([], [])).toBeNull();
    });

    it("names choices known only by id", () => {
        expect(chosenOf({ id: "GET,PUT", identifier: "GET,PUT" }, (id) => id === "GET" ? "Read" : undefined))
            .toEqual([{ id: "GET", identifier: "Read" }, { id: "PUT", identifier: "PUT" }]);
        expect(chosenOf(null)).toEqual([]);
    });
});

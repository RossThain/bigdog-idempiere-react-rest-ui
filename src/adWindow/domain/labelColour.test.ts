import {describe, expect, it} from "vitest";
import {labelColour, nameUuid} from "./labelColour";

// The expected values were worked out apart from this code, from MD5 and Java's hashCode.
describe("labelColour", () => {
    it("makes the UUID Java's nameUUIDFromBytes makes", () => {
        expect(nameUuid("617")).toBe("5d44ee6f-2c3f-31b7-b125-876103c8f6c4");
        expect(nameUuid("Customer complaint")).toBe("5aa95227-1ec9-34f9-8e02-359d143beb64");
    });

    it("picks the colour the server picks", () => {
        expect(labelColour("617")).toBe("#3178C1");
        expect(labelColour("Urgent")).toBe("#A6BDD7");
        expect(labelColour("Customer complaint")).toBe("#F6768E");
    });
});

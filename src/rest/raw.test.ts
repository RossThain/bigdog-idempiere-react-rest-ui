import {describe, expect, it} from "vitest";
import {toRecordValue} from "./raw";

describe("toRecordValue", () => {
    it("reads a field with several choices by their names", () => {
        const choice = (id: string, identifier: string) => ({ id, identifier });
        expect(toRecordValue({ propertyLabel: "Business Partner", selections: [choice("118", "Joe Block")] }))
            .toEqual({ id: "118", identifier: "Joe Block", selections: [choice("118", "Joe Block")] });
        expect(toRecordValue({ selections: [choice("118", "Joe Block"), choice("112", "Standard")] }))
            .toEqual({ id: "118,112", identifier: "Joe Block, Standard", selections: [choice("118", "Joe Block"), choice("112", "Standard")] });
        expect(toRecordValue({ selections: [] })).toBeNull();
    });

    it("reads a lookup, and leaves out what it doesn't know", () => {
        expect(toRecordValue({ id: 100, identifier: "USD" })).toEqual({ id: 100, identifier: "USD" });
        expect(toRecordValue({ other: 1 })).toBeNull();
    });

    it("reads an image, and list values the server has no name for", () => {
        expect(toRecordValue({ id: 5, data: "iVBOR", "model-name": "ad_image" })).toEqual({ id: 5, identifier: "", data: "iVBOR" });
        expect(toRecordValue({ id: "GET,PUT", "model-name": "ad_ref_list" })).toEqual({ id: "GET,PUT", identifier: "GET,PUT" });
    });
});

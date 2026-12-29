import {describe, expect, it} from "vitest";
import {pickSchema} from "./accountingContext";

const schema = (id: number, only?: number) => ({ id, values: { AD_OrgOnly_ID: only ? { id: only, identifier: "" } : null } });

describe("pickSchema", () => {
    it("takes the client's primary schema", () => {
        expect(pickSchema([schema(101), schema(200000)], 200000, 11)?.id).toBe(200000);
    });

    it("takes the one kept to the organization logged in to, over the primary", () => {
        const schemas = [schema(101), schema(200000, 50000)];
        expect(pickSchema(schemas, 101, 50000)?.id).toBe(200000);
        expect(pickSchema(schemas, 101, 11)?.id).toBe(101);
    });

    it("takes the primary with no organization", () => {
        expect(pickSchema([schema(101), schema(102)], 101, undefined)?.id).toBe(101);
    });
});

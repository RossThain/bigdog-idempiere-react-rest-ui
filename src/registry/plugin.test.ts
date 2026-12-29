import {describe, expect, it} from "vitest";
import type {FieldDefinition} from "../rest/types";
import {mergePlugins} from "./plugin";

const A = () => null;
const B = () => null;
const field = { columnName: "Name" } as FieldDefinition;

describe("mergePlugins", () => {
    it("lets the later plugin win, over the defaults too", () => {
        const registry = mergePlugins([
            { name: "first", openers: { W: A }, forms: { "x.Form": A }, fieldEditors: [() => A] },
            { name: "second", openers: { W: B }, fieldEditors: [() => B] },
        ], { openers: { W: A, P: A } });
        expect(registry.openers).toEqual({ W: B, P: A });
        expect(registry.forms).toEqual({ "x.Form": A });
        expect(registry.fieldEditors.map((resolve) => resolve(field, 1))).toEqual([B, A]);
    });

    it("keeps a resolver that doesn't answer out of the way", () => {
        const registry = mergePlugins([
            { name: "first", fieldEditors: [() => A] },
            { name: "second", fieldEditors: [() => undefined] },
        ]);
        expect(registry.fieldEditors.map((resolve) => resolve(field, 1))).toEqual([undefined, A]);
    });
});

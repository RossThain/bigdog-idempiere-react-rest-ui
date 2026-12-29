import {expect, it} from "vitest";
import {toListValues} from "./references";

it("reads a list reference's values", () => {
    expect(toListValues({ reflist: [{ value: "K", name: "Credit Card" }, { value: "S" }] }))
        .toEqual([{ value: "K", name: "Credit Card" }, { value: "S", name: "" }]);
    expect(toListValues({})).toEqual([]);
});

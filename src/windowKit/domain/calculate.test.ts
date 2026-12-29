import {describe, expect, it} from "vitest";
import {calculate} from "./calculate";

describe("calculate", () => {
    it.each([
        ["1 + 2 * 3", 7],
        ["(1 + 2) * 3", 9],
        ["10 - 4 - 3", 3],
        ["12 / 4 / 3", 1],
        ["0.1 + 0.2", 0.3],
        ["-5 + 2", -3],
        ["2 * -3", -6],
        ["50 * 10 % ", 5],
        ["007 + 1", 8],
        [".5 * 2", 1],
        ["42", 42],
    ])("works out %s", (text, result) => {
        expect(calculate(text)).toBe(result);
    });

    it("reads the login language's decimal separator", () => {
        expect(calculate("1,5 * 2", ",")).toBe(3);
    });

    it.each(["", "1 +", "(1 + 2", "1 2", "10 % 5", "1 / 0", "alert(1)", "1,234", "2)"])("gives nothing for %s", (text) => {
        expect(calculate(text)).toBeUndefined();
    });
});

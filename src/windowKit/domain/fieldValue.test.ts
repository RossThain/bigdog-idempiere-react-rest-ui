import {describe, expect, it} from "vitest";
import {DISPLAY_TYPE} from "../../rest/types";
import {formatValue, toLocale, valueKind} from "./fieldValue";

const format = (displayType: number, value: Parameters<typeof formatValue>[1]) =>
    formatValue({ displayType }, value, "en-GB");

describe("formatValue", () => {
    it("formats numbers as iDempiere does for each type", () => {
        expect(format(DISPLAY_TYPE.integer, 1234)).toBe("1,234");
        expect(format(DISPLAY_TYPE.amount, 50.6)).toBe("50.60");
        expect(format(DISPLAY_TYPE.amount, 0.125)).toBe("0.125");
        expect(format(DISPLAY_TYPE.quantity, 3)).toBe("3");
        expect(format(DISPLAY_TYPE.number, 3)).toBe("3.0");
    });

    it("shows a date as the day it is, whatever the time zone", () => {
        expect(format(DISPLAY_TYPE.date, "2024-11-27")).toBe("27/11/2024");
    });

    it("shows a lookup's identifier, a yes/no as Yes or No, and empty as nothing", () => {
        expect(format(DISPLAY_TYPE.tableDir, { id: 1000000, identifier: "GardenWorld" })).toBe("GardenWorld");
        expect(format(DISPLAY_TYPE.yesNo, true)).toBe("Yes");
        expect(format(DISPLAY_TYPE.string, null)).toBe("");
        expect(format(DISPLAY_TYPE.string, undefined)).toBe("");
        expect(format(DISPLAY_TYPE.string, "JoeBlock")).toBe("JoeBlock");
    });
});

describe("valueKind", () => {
    it("groups display types by the value they hold", () => {
        expect(valueKind(DISPLAY_TYPE.search)).toBe("lookup");
        expect(valueKind(DISPLAY_TYPE.list)).toBe("lookup");
        expect(valueKind(DISPLAY_TYPE.costPrice)).toBe("number");
        expect(valueKind(DISPLAY_TYPE.memo)).toBe("text");
        expect(valueKind(DISPLAY_TYPE.button)).toBe("button");
    });
});

it("turns a login language into a locale", () => {
    expect(toLocale("en_GB")).toBe("en-GB");
    expect(toLocale(undefined)).toBeUndefined();
});

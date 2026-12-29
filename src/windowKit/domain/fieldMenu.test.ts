import {describe, expect, it} from "vitest";
import {DISPLAY_TYPE} from "../../rest/types";
import {fieldMenuEntries} from "./fieldMenu";
import {lengthStatus} from "./lengthStatus";
import plainField from "./plainField";

const field = (displayType: number) => plainField(1, "Name", "Name", displayType);

describe("a field's menu", () => {
    it("offers a lookup everything but the text editor", () => {
        expect(fieldMenuEntries(field(DISPLAY_TYPE.search))).toEqual(["zoom", "refresh", "preference", "new", "update", "location", "changeLog"]);
    });

    it("offers text its editor, and a number neither that nor a refresh", () => {
        expect(fieldMenuEntries(field(DISPLAY_TYPE.string))).toEqual(["preference", "editor", "changeLog"]);
        expect(fieldMenuEntries(field(DISPLAY_TYPE.amount))).toEqual(["preference", "changeLog"]);
        expect(fieldMenuEntries(field(DISPLAY_TYPE.list))).toEqual(["refresh", "preference", "changeLog"]);
    });

    it("keeps no preference or change log for a virtual column", () => {
        expect(fieldMenuEntries({ ...field(DISPLAY_TYPE.string), virtual: true })).toEqual(["editor"]);
    });

    it("has none for a button, or a hidden text", () => {
        expect(fieldMenuEntries(field(DISPLAY_TYPE.button))).toEqual([]);
        expect(fieldMenuEntries({ ...field(DISPLAY_TYPE.string), encrypted: true })).toEqual([]);
    });
});

it("says how long a text is against its limit", () => {
    expect([lengthStatus(3, 5), lengthStatus(5, 5), lengthStatus(6, 5)]).toEqual(["3 < 5", "5 = 5", "6 > 5"]);
});

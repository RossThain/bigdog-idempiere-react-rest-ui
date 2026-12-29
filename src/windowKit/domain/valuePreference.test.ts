import {describe, expect, it} from "vitest";
import {preferenceFilter} from "../../rest/preferences";
import {DISPLAY_TYPE} from "../../rest/types";
import {mayChange, preferenceExplanation, preferenceValue, startLevels} from "./valuePreference";

const stored = (displayType: number, value: Parameters<typeof preferenceValue>[1]) => preferenceValue({ displayType }, value);

describe("value preference", () => {
    it("is for the whole client only where the role may set it so", () => {
        expect(startLevels("C").organization).toBe(false);
        expect(startLevels("O").organization).toBe(true);
        expect(mayChange("O")).toEqual({ organization: false, user: true, window: true, process: true });
        expect(mayChange("U")).toEqual({ organization: false, user: false, window: true, process: true });
    });

    it("says who it is for", () => {
        expect(preferenceExplanation(startLevels("C"))).toBe("For all Organizations of this Client, this User and this Window");
        expect(preferenceExplanation({ organization: true, user: false, window: false, process: true }))
            .toBe("For this Client and Organization, all Users and all Windows");
    });

    it("stores a value as iDempiere reads it back", () => {
        expect(stored(DISPLAY_TYPE.search, { id: 118, identifier: "Joe Block" })).toBe("118");
        expect(stored(DISPLAY_TYPE.yesNo, true)).toBe("Y");
        expect(stored(DISPLAY_TYPE.date, "2026-12-29")).toBe("2026-12-29");
        expect(stored(DISPLAY_TYPE.dateTime, "2026-12-29T11:05:09")).toBe("2026-12-29 11:05:09");
    });

    it("stores an empty lookup or date, but has no way to for text", () => {
        expect(stored(DISPLAY_TYPE.search, null)).toBe("-1");
        expect(stored(DISPLAY_TYPE.date, null)).toBe(" ");
        expect(stored(DISPLAY_TYPE.string, null)).toBeUndefined();
    });

    it("finds only the preference for exactly the same people and place", () => {
        const filter = preferenceFilter({ clientId: 11, organizationId: 0, windowId: 143, attribute: "O'x" });
        expect(filter).toContain("AD_User_ID eq null and AD_Window_ID eq 143");
        expect(filter).toContain("Attribute eq 'O''x'");
        expect(filter).toContain("AD_Process_ID eq null");
        expect(filter).toContain("PreferenceFor eq 'W'");
    });

    it("keeps a process's parameters apart from a window's fields", () => {
        const scope = { clientId: 11, organizationId: 0, attribute: "M_Warehouse_ID" };
        expect(preferenceFilter({ ...scope, processId: 125 })).toContain("AD_Process_ID eq 125");
        const everyProcess = preferenceFilter({ ...scope, processId: null });
        expect(everyProcess).toContain("AD_Process_ID eq null");
        expect(everyProcess).toContain("PreferenceFor eq 'P'");
        expect(preferenceExplanation(startLevels("C"), true))
            .toBe("For all Organizations of this Client, this User and this Window and this Process");
    });
});

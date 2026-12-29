import {describe, expect, it} from "vitest";
import {businessPartner} from "../../../fixtures/windows";
import {isToSave, missingQuickFields, quickEntryTabs, quickFieldState, withSaved} from "./quickEntry";
import {createWindowState, newRecord, setValue} from "./windowState";

const QUICK: Record<string, string[]> = { "business-partner": ["Name"], "contact-user": ["Name", "EMail"], "interest-area": ["R_InterestArea_ID"] };

const definition = () => {
    const window = businessPartner();
    return { ...window, tabs: window.tabs.map((tab) => ({ ...tab, fields: tab.fields.map((field) =>
        ({ ...field, quickEntry: QUICK[tab.slug]?.includes(field.columnName) })) })) };
};
const entry = () => {
    const window = definition();
    const tabs = quickEntryTabs(window);
    let state = createWindowState(window);
    for(const { index } of tabs) state = newRecord(state, index, { IsActive: true });
    return { state, tabs, contact: tabs[1].index };
};

describe("quick entry", () => {
    it("takes the first tab and those right under it", () => {
        expect(quickEntryTabs(definition()).map(({ tab }) => tab.slug)).toEqual(["business-partner", "contact-user"]);
    });

    it("lets a detail tab be filled in before the main record is saved", () => {
        const { state, tabs, contact } = entry();
        expect(quickFieldState(state, contact, tabs[1].fields[0], {}).editable).toBe(true);
    });

    it("saves a detail record, and asks for its mandatory fields, only once something is typed in it", () => {
        const { state, tabs, contact } = entry();
        const named = setValue(state, 0, "Name", "Ann's");
        expect(isToSave(named, 0)).toBe(true);
        expect(isToSave(named, contact)).toBe(false);
        expect(missingQuickFields(state, tabs, {}).map(({ tabIndex, field }) => [tabIndex, field.columnName])).toEqual([[0, "Name"]]);
        expect(missingQuickFields(named, tabs, {})).toEqual([]);
        expect(missingQuickFields(setValue(named, contact, "EMail", "a@b.c"), tabs, {}).map(({ tabIndex }) => tabIndex)).toEqual([contact]);
    });

    it("keeps what is typed in the detail tabs when the main record is saved", () => {
        const { state, contact } = entry();
        const saved = withSaved(setValue(state, contact, "Name", "Ann"), 0, { id: 5, values: { C_BPartner_ID: 5 } });
        expect(isToSave(saved, 0)).toBe(false);
        expect(saved.tabs[contact].values.Name).toBe("Ann");
    });
});

import {describe, expect, it} from "vitest";
import {businessPartner, salesOrder} from "../../../fixtures/windows";
import {applyServerValues, changedValues, childTabIndexes, createWindowState, editedValues, hasEdits, isDirty, newRecord, parentTabIndex, saveQuestion, sentValues, setRecord, setValue, tabChain, undo, withEmptied} from "./windowState";

const order = { id: 1000, values: { C_Order_ID: 1000, DocumentNo: "1000", C_BPartner_ID: { id: 117, identifier: "Joe" } } };
const line = { id: 2000, values: { C_OrderLine_ID: 2000, C_Order_ID: 1000, QtyEntered: 1 } };

describe("tabs", () => {
    it("finds a tab's parent, the nearest tab before it one level up", () => {
        const window = businessPartner();
        const index = (slug: string) => window.tabs.findIndex((tab) => tab.slug === slug);
        expect(parentTabIndex(window, index("business-partner"))).toBeUndefined();
        expect(parentTabIndex(window, index("interest-area"))).toBe(index("contact-user"));
        expect(parentTabIndex(window, index("location"))).toBe(index("business-partner"));
        expect(childTabIndexes(window, index("contact-user")).map((child) => window.tabs[child].slug))
            .toEqual(["interest-area", "bp-access"]);
        expect(tabChain(window, index("bp-access"))).toEqual([index("bp-access"), index("contact-user"), index("business-partner")]);
    });
});

describe("record state", () => {
    it("starts with no record in any tab", () => {
        const state = createWindowState(salesOrder(), { IsSOTrx: "Y" });
        expect(state.context).toEqual({ IsSOTrx: "Y" });
        expect(state.tabs.every((tab) => tab.saved === null && !tab.isNew && !isDirty(tab))).toBe(true);
    });

    it("empties the tabs below when a record changes", () => {
        let state = createWindowState(salesOrder());
        state = setRecord(state, 0, order);
        state = setRecord(state, 1, line);
        expect(state.tabs[1].saved).toBe(line);
        state = setRecord(state, 0, { ...order, id: 1001 });
        expect(state.tabs[1].saved).toBeNull();
    });

    it("tracks which values changed, and forgets a change put back", () => {
        let state = setRecord(createWindowState(salesOrder()), 0, order);
        state = setValue(state, 0, "DocumentNo", "1001");
        state = setValue(state, 0, "C_BPartner_ID", { id: 118, identifier: "Jane" });
        expect(state.tabs[0].changed).toEqual(["DocumentNo", "C_BPartner_ID"]);
        expect(changedValues(state.tabs[0])).toEqual({ DocumentNo: "1001", C_BPartner_ID: { id: 118, identifier: "Jane" } });

        // The same lookup by id, even with another identifier, is no change.
        state = setValue(state, 0, "C_BPartner_ID", { id: 117, identifier: "" });
        state = setValue(state, 0, "DocumentNo", "1000");
        expect(isDirty(state.tabs[0])).toBe(false);
    });

    it("leaves the state it was given as it was", () => {
        const before = setRecord(createWindowState(salesOrder()), 0, order);
        setValue(before, 0, "DocumentNo", "1001");
        expect(before.tabs[0].values.DocumentNo).toBe("1000");
    });

    it("undoes edits back to the saved record", () => {
        let state = setRecord(createWindowState(salesOrder()), 0, order);
        state = undo(setValue(state, 0, "DocumentNo", "1001"), 0);
        expect(state.tabs[0].values.DocumentNo).toBe("1000");
        expect(isDirty(state.tabs[0])).toBe(false);
    });

    it("starts a new record, which undo drops", () => {
        let state = setRecord(createWindowState(salesOrder()), 0, order);
        state = setRecord(state, 1, line);
        state = newRecord(state, 0, { IsSOTrx: true });
        expect(state.tabs[0]).toMatchObject({ saved: null, isNew: true, values: { IsSOTrx: true }, changed: ["IsSOTrx"] });
        expect(state.tabs[1].saved).toBeNull();

        state = setValue(state, 0, "Description", null);
        expect(state.tabs[0].changed).toEqual(["IsSOTrx", "Description"]);
        expect(undo(state, 0).tabs[0]).toMatchObject({ saved: null, isNew: false, values: {} });
    });
});

describe("applyServerValues", () => {
    it("takes the values a callout changed as edits, and keeps those the server left out", () => {
        let state = setRecord(createWindowState(salesOrder()), 0, order);
        state = setValue(state, 0, "C_BPartner_ID", { id: 118, identifier: "Jane" });
        state = applyServerValues(state, 0, {
            C_BPartner_ID: { id: 118, identifier: "Jane" },
            M_PriceList_ID: { id: 101, identifier: "Standard" },
            DocumentNo: "1000",
        });
        expect(state.tabs[0].changed).toEqual(["C_BPartner_ID", "M_PriceList_ID"]);
        expect(state.tabs[0].values.M_PriceList_ID).toEqual({ id: 101, identifier: "Standard" });
        expect(state.tabs[0].values.C_Order_ID).toBe(1000);
    });
});

describe("withEmptied", () => {
    const lookup = { id: 5, identifier: "Hartford" };
    const opened = setRecord(createWindowState(salesOrder()), 0, { id: 1000,
        values: { ...order.values, C_BPartner_Location_ID: lookup, DropShip_Location_ID: lookup, Description: "x" } });

    it("empties a lookup the server left out, but not one its display logic may hide, nor a text", () => {
        expect(withEmptied(opened, 0, { C_BPartner_ID: { id: 118, identifier: "New" } }))
            .toEqual({ C_BPartner_ID: { id: 118, identifier: "New" }, C_BPartner_Location_ID: null });
    });

    it("keeps what the user set", () => {
        const edited = setValue(opened, 0, "C_BPartner_Location_ID", { id: 6, identifier: "Boston" });
        expect(withEmptied(edited, 0, { C_BPartner_ID: order.values.C_BPartner_ID })).not.toHaveProperty("C_BPartner_Location_ID");
    });
});

describe("editedValues", () => {
    it("holds what the user set, not the defaults or what callouts set", () => {
        let state = newRecord(createWindowState(salesOrder()), 0, { DocumentNo: "<1>", PriceList: 0 });
        state = setValue(state, 0, "M_Product_ID", { id: 5, identifier: "Roll" });
        state = applyServerValues(state, 0, { C_UOM_ID: { id: 9, identifier: "Split Unit" }, PriceList: 7.04 });
        expect(editedValues(state.tabs[0])).toEqual({ M_Product_ID: { id: 5, identifier: "Roll" } });
        expect(state.tabs[0].values.PriceList).toBe(7.04);
    });
});

describe("sentValues", () => {
    it("empties a lookup with -1, which the server takes, and any other field with null", () => {
        const order = { id: 1, values: { C_BPartner_ID: { id: 5, identifier: "Joe" }, POReference: "A" } };
        let state = setRecord(createWindowState(salesOrder()), 0, order);
        state = setValue(setValue(state, 0, "C_BPartner_ID", null), 0, "POReference", null);
        expect(sentValues([{ columnName: "C_BPartner_ID", displayType: 30 }, { columnName: "POReference", displayType: 10 }], state.tabs[0]))
            .toEqual({ C_BPartner_ID: -1, POReference: null });
    });
});

describe("hasEdits", () => {
    const opened = setRecord(createWindowState(salesOrder()), 0, order);

    it("is false for a saved record, and again once its edit is undone", () => {
        expect(hasEdits(opened)).toBe(false);
        const edited = setValue(opened, 0, "Description", "x");
        expect(hasEdits(edited)).toBe(true);
        expect(hasEdits(undo(edited, 0))).toBe(false);
    });

    it("counts a new record only once something is typed in it, in any tab", () => {
        const added = applyServerValues(newRecord(opened, 1), 1, { QtyEntered: 1 });
        expect(hasEdits(added)).toBe(false);
        expect(hasEdits(setValue(added, 1, "QtyEntered", 5))).toBe(true);
    });
});

describe("saveQuestion", () => {
    const opened = setRecord(createWindowState(salesOrder()), 0, order);
    const edited = setValue(opened, 0, "Description", "x");

    it("asks only when moving on with Automatic Commit off", () => {
        expect(saveQuestion(edited, 0, true, false)).toEqual(["Do you want to save changes?"]);
        expect(saveQuestion(edited, 0, true, true)).toBeUndefined();
        expect(saveQuestion(edited, 0, false, false)).toBeUndefined();
        expect(saveQuestion(opened, 0, true, false)).toBeUndefined();
    });

    it("asks at every save of a tab with a warning", () => {
        const definition = { ...edited.definition, tabs: edited.definition.tabs.map((tab) => ({ ...tab, commitWarning: "Careful.\nLog in again.\n" })) };
        const lines = ["Do you want to save changes?", "Careful.", "Log in again."];
        expect(saveQuestion({ ...edited, definition }, 0, false, true)).toEqual(lines);
        expect(saveQuestion({ ...opened, definition }, 0, false, true)).toBeUndefined();
    });
});

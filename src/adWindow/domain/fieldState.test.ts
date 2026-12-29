import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import type {RecordValue} from "../../rest/types";
import {fieldState, isTabDisplayed, isTabReadOnly, missingMandatory, tabFieldStates} from "./fieldState";
import {createWindowState, newRecord, setRecord, type WindowState} from "./windowState";

const login = { "#AD_Client_ID": 11 };

const draftOrder: Record<string, RecordValue> = {
    C_Order_ID: 1000,
    DocumentNo: "1000",
    IsActive: true,
    Processed: false,
    IsSOTrx: true,
    OrderType: "SO",
    DeliveryViaRule: { id: "P", identifier: "Pickup" },
    PaymentRule: { id: "P", identifier: "On Credit" },
    DocAction: { id: "CO", identifier: "Complete" },
};

const withOrder = (values: Record<string, RecordValue> = {}) =>
    setRecord(createWindowState(salesOrder()), 0, { id: 1000, values: { ...draftOrder, ...values } });

const header = (state: WindowState, columnName: string) =>
    tabFieldStates(state, 0, login)[columnName];

describe("fieldState", () => {
    it("shows a field by its display logic, and makes it mandatory by its mandatory logic", () => {
        expect(header(withOrder(), "M_Shipper_ID")).toMatchObject({ displayed: false, mandatory: false });
        expect(header(withOrder({ DeliveryViaRule: { id: "T", identifier: "Shipper" } }), "M_Shipper_ID"))
            .toEqual({ displayed: true, editable: true, mandatory: true });
    });

    it("never shows a field that isn't displayed", () => {
        expect(header(withOrder(), "C_Order_ID")).toEqual({ displayed: false, editable: false, mandatory: false });
    });

    it("leaves the fields the server fills in optional", () => {
        expect(header(withOrder(), "DocumentNo").mandatory).toBe(false);
        expect(header(withOrder(), "C_BPartner_ID").mandatory).toBe(true);
    });

    it("lets a field that isn't updateable be edited only on a new record", () => {
        expect(header(withOrder(), "DocumentNo").editable).toBe(false);
        const created = newRecord(createWindowState(salesOrder()), 0, { IsActive: true });
        expect(header(created, "DocumentNo").editable).toBe(true);
    });

    it("locks a processed record, except its document action", () => {
        const processed = withOrder({ Processed: true });
        expect(header(processed, "C_BPartner_ID").editable).toBe(false);
        expect(header(processed, "DocAction").editable).toBe(true);
    });

    it("locks an inactive record, except its Active flag", () => {
        const inactive = withOrder({ IsActive: false });
        expect(header(inactive, "C_BPartner_ID").editable).toBe(false);
        const isActive = salesOrder().tabs[0].fields.find((field) => field.columnName === "IsActive")!;
        expect(fieldState(inactive, 0, isActive, login).editable).toBe(true);
    });

    it("reads the login context", () => {
        expect(header(withOrder({ Processed: true }), "Posted").displayed).toBe(false);
        const showAccounting = tabFieldStates(withOrder({ Processed: true }), 0, { ...login, "#ShowAcct": "Y" });
        expect(showAccounting.Posted).toMatchObject({ displayed: true, editable: true });
    });

    it("never lets the link column be edited", () => {
        const state = newRecord(withOrder(), 1, { C_Order_ID: 1000, IsActive: true });
        expect(tabFieldStates(state, 1, login).C_Order_ID.editable).toBe(false);
    });
});

describe("tab state", () => {
    it("shows a tab by its display logic, read from the record above", () => {
        expect(isTabDisplayed(withOrder(), 4, login)).toBe(false);
        expect(isTabDisplayed(withOrder({ PaymentRule: { id: "M", identifier: "Mixed POS Payment" } }), 4, login)).toBe(true);
        expect(isTabDisplayed(withOrder(), 1, login)).toBe(true);
    });

    it("makes a tab read-only by its logic, and while the record above is new", () => {
        expect(isTabReadOnly(withOrder(), 1, login)).toBe(false);
        expect(isTabReadOnly(withOrder({ Processed: true }), 1, login)).toBe(true);
        expect(isTabReadOnly(newRecord(createWindowState(salesOrder()), 0, {}), 1, login)).toBe(true);
    });

    it("reads a tab's logic from its own record first", () => {
        // The Order Line tab's `@Processed@=Y` is about the line's own Processed.
        const line = (processed: boolean) => setRecord(withOrder({ Processed: true }), 1, {
            id: 2000, values: { C_OrderLine_ID: 2000, C_Order_ID: 1000, IsActive: true, Processed: processed },
        });
        expect(isTabReadOnly(line(false), 1, login)).toBe(false);
        expect(isTabReadOnly(line(true), 1, login)).toBe(true);
    });

    it("locks the fields of a read-only tab, except those always updatable", () => {
        const state = setRecord(withOrder({ Processed: true }), 1, {
            id: 2000, values: { C_OrderLine_ID: 2000, C_Order_ID: 1000, IsActive: true, Processed: true },
        });
        const editable = Object.entries(tabFieldStates(state, 1, login))
            .filter(([, field]) => field.editable)
            .map(([columnName]) => columnName);
        expect(editable).toEqual(["Description", "CreateShipment", "CreateProduction"]);
    });
});

describe("a record the server sent without IsActive", () => {
    it("is treated as active, as the windows endpoints leave hidden fields out", () => {
        const window = salesOrder();
        const state = newRecord(createWindowState(window), 0, { DateOrdered: "2026-12-07" });
        const dateOrdered = window.tabs[0].fields.find((field) => field.columnName === "DateOrdered")!;
        expect(fieldState(state, 0, dateOrdered, {}).editable).toBe(true);
    });
});

describe("missingMandatory", () => {
    it("names the shown mandatory fields that are empty", () => {
        const window = salesOrder();
        const state = newRecord(createWindowState(window), 0, { DateOrdered: "2026-12-07", C_BPartner_ID: null });
        const missing = missingMandatory(state, 0, login).map((field) => field.columnName);
        expect(missing).toContain("C_BPartner_ID");
        expect(missing).not.toContain("DateOrdered");
        expect(missing).not.toContain("DocumentNo");
    });
});

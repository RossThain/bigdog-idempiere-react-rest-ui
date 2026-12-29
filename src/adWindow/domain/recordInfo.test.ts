import {describe, expect, it} from "vitest";
import type {ChangeLogEntry, LoggedColumn} from "../../rest/recordInfo";
import {DISPLAY_TYPE} from "../../rest/types";
import plainField from "../../windowKit/domain/plainField";
import {changeLogRows, loggedText, recordInfoText, recordSelect, statusAction, toTimeline, type ChangeLog} from "./recordInfo";

const audit = { created: "2026-12-29T11:00:00Z", createdBy: "Ann", updated: "2026-12-29T11:00:00Z", updatedBy: "Ann", uid: "u-1" };
const order = { tab: { tableId: 259, tableName: "C_Order", keyColumnName: "C_Order_ID", fields: [] }, recordId: 5, values: {} };
const keyless = { tab: { tableId: 1, tableName: "AD_Role_OrgAccess", fields: ["AD_Role_ID", "AD_Org_ID"].map((name, index) =>
    ({ ...plainField(index, name, name, DISPLAY_TYPE.tableDir), parent: true })) }, uid: "u-2",
    values: { AD_Role_ID: { id: 102, identifier: "Admin" }, AD_Org_ID: { id: 11, identifier: "HQ" } } };

const column = (id: number, columnName: string, displayType: number, purchaseName?: string): LoggedColumn =>
    ({ id, columnName, name: columnName + " name", purchaseName, displayType });
const columns = new Map([column(1, "DocStatus", DISPLAY_TYPE.list), column(2, "Description", DISPLAY_TYPE.string),
    column(3, "C_BPartner_ID", DISPLAY_TYPE.search, "Supplier"), column(4, "Processed", DISPLAY_TYPE.yesNo),
    column(5, "GrandTotal", DISPLAY_TYPE.amount), column(6, "DateOrdered", DISPLAY_TYPE.date)].map((item) => [item.id, item]));
const names = new Map([[3, new Map([["118", "Joe Block"]])]]);
const entry = (columnId: number, oldValue: string | null, newValue: string | null, trxName: string, created: string): ChangeLogEntry =>
    ({ columnId, oldValue, newValue, trxName, created, updated: created, createdBy: "Bob", updatedBy: "Bob" });
const shown = { fields: new Map([["Description", "Description"], ["C_BPartner_ID", "Business Partner"]]), windowName: "Sales Order",
    recordName: "Sales Order", docActions: [{ value: "CO", name: "Complete" }], docStatuses: [{ value: "RE", name: "Reversed" }] };

describe("record info", () => {
    it("tells who changed a record only once it was changed", () => {
        expect(recordInfoText(order, audit)).not.toContain("Updated By");
        expect(recordInfoText(order, { ...audit, updatedBy: "Bob" })).toContain("Updated By: Bob");
        expect(recordInfoText(order, audit)).toContain("C_Order\nC_Order_ID=5\nC_Order_UU=u-1");
    });

    it("names a record with no key of its own by its parents and its UUID", () => {
        expect(recordInfoText(keyless, audit)).toContain("AD_Role_ID=102 - AD_Org_ID=11");
        expect(recordSelect(keyless)).toBe("SELECT * FROM AD_Role_OrgAccess WHERE AD_Role_OrgAccess_UU='u-2'");
        expect(recordSelect(order)).toBe("SELECT * FROM C_Order WHERE C_Order_ID=5");
    });

    it("shows logged values as the column does", () => {
        const text = (id: number, value: string | null, dateOnly = false) => loggedText(columns.get(id), value, names, "en-US", dateOnly);
        expect(text(2, null)).toBe("");
        expect(text(4, "false")).toBe("No");
        expect(text(4, "Y")).toBe("Yes");
        expect(text(5, "1234.5")).toBe("1,234.50");
        expect(text(3, "118")).toBe("Joe Block");
        expect(text(3, "999")).toBe("999");
        expect(text(6, "2026-12-29 00:00:00.0", true)).toBe("12/29/26");
        expect(text(6, "2026-12-29 00:00:00.0")).toMatch(/^12\/29\/26, 12:00:00\sAM$/);
    });

    it("uses the purchase name in a purchase window", () => {
        const log: ChangeLog = { entries: [entry(3, null, "118", "t1", "2026-12-29T12:00:00Z")], columns, names };
        expect(changeLogRows(log, true)[0].values.name).toBe("C_BPartner_ID name");
        expect(changeLogRows(log, false)[0].values.name).toBe("Supplier");
    });

    it("tells each save, the document actions and the creation, the latest first", () => {
        const statuses = [entry(1, "DR", "IP", "t2", "2026-12-29T13:00:00Z"), entry(1, "IP", "CO", "t2", "2026-12-29T13:00:00Z")];
        const timeline = (ordered: ChangeLogEntry[]) => toTimeline({ columns, names, entries: [...ordered, entry(4, "false", "true", "t2", "2026-12-29T13:00:00Z"),
            entry(2, null, "a", "t1", "2026-12-29T12:00:00Z"), entry(3, "118", null, "t1", "2026-12-29T12:00:00Z"),
            entry(5, "1", "2", "t0", "2026-12-29T11:30:00Z")] }, audit, shown);
        const expected = [
            { user: "Bob", date: "2026-12-29T13:00:00Z", docAction: "Complete", subject: "Sales Order" },
            { user: "Bob", date: "2026-12-29T12:00:00Z", changes: [{ field: "Description", oldValue: "", newValue: "a" },
                { field: "Business Partner", oldValue: "Joe Block", newValue: "" }] },
            { user: "Ann", date: "2026-12-29T11:00:00Z", subject: "Sales Order" },
        ];
        // Whichever order the save's two statuses come in.
        expect(timeline(statuses)).toEqual(expected);
        expect(timeline([...statuses].reverse())).toEqual(expected);
    });

    it("names the action by the statuses", () => {
        expect(statusAction("CO", "IP")).toBe("RE");
        expect(statusAction("DR", "IP")).toBe("PR");
        expect(statusAction("CO", "RE")).toBe("RA");
        expect(statusAction("IP", "DR")).toBeUndefined();
    });
});

import {describe, expect, it} from "vitest";
import {businessPartner, salesOrder} from "../../fixtures/windows";

const field = (tab: { fields: { columnName: string }[] }, columnName: string) => {
    const found = tab.fields.find((candidate) => candidate.columnName === columnName);
    if(!found) throw new Error("No field " + columnName);
    return found;
}

describe("toWindowDefinition", () => {
    it("reads the window and its tabs in order, with their slugs", () => {
        const window = salesOrder();
        // The name is as the dictionary has it, trailing space included.
        expect(window).toMatchObject({ id: 143, slug: "sales-order", name: "Sales Order ", windowType: "T" });
        expect(window.tabs.map((tab) => [tab.slug, tab.tabLevel])).toEqual([
            ["order", 0], ["order-line", 1], ["order-tax", 1], ["payment-schedule", 1], ["pos-payment", 1],
        ]);
    });

    it("reads each tab's table, and whether it is high volume", () => {
        const [order, line] = salesOrder().tabs;
        expect(order).toMatchObject({ tableName: "C_Order", highVolume: true });
        expect(line).toMatchObject({ tableName: "C_OrderLine", highVolume: false });
    });

    it("finds each tab's key and link column", () => {
        const [order, line, tax] = salesOrder().tabs;
        expect(order.keyColumnName).toBe("C_Order_ID");
        expect(line).toMatchObject({ keyColumnName: "C_OrderLine_ID", linkColumnName: "C_Order_ID" });
        // C_OrderTax has a key of two columns, so no single key column.
        expect(tax).toMatchObject({ keyColumnName: undefined, linkColumnName: "C_Order_ID" });

        const contactTabs = businessPartner().tabs;
        expect(contactTabs.find((tab) => tab.slug === "interest-area")?.linkColumnName).toBe("AD_User_ID");
    });

    it("reads tab logic", () => {
        const tabs = salesOrder().tabs;
        expect(tabs[1].readOnlyLogic).toBe("@Processed@=Y");
        expect(tabs[4]).toMatchObject({ displayLogic: "@PaymentRule@=M", readOnlyLogic: "@Processed@=Y" });
    });

    it("merges each field with its column", () => {
        const order = salesOrder().tabs[0];
        expect(field(order, "C_Order_ID")).toMatchObject({ key: true, displayed: false, displayType: 13 });
        // AD_Field.IsUpdateable is a Y/N list: N here, over the column's Y.
        expect(field(order, "DocumentNo")).toMatchObject({ updateable: false, mandatory: true, displayed: true });
        expect(field(order, "DocAction")).toMatchObject({ displayType: 28, defaultValue: "CO", fieldGroup: "Status" });
        expect(field(order, "M_Shipper_ID")).toMatchObject({
            displayLogic: "@DeliveryViaRule@='T'",
            mandatoryLogic: "@DeliveryViaRule@='T'",
            mandatory: false,
        });
        expect(field(order, "C_BPartner_ID")).toMatchObject({ displayType: 30, mandatory: true, updateable: true });
    });

    it("orders fields by sequence", () => {
        const seqNos = salesOrder().tabs[0].fields.map((candidate) => candidate.seqNo);
        expect(seqNos).toEqual([...seqNos].sort((a, b) => a - b));
    });
});

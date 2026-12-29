import {describe, expect, it} from "vitest";
import {businessPartner, salesOrder} from "../../../fixtures/windows";
import {findFields, findFilter} from "./findFilter";

const columns = (fields: { columnName: string }[]) => fields.map((field) => field.columnName);

describe("findFields", () => {
    it("offers the selection columns in SeqNoSelection order, the others behind more", () => {
        const { fields, more } = findFields(businessPartner().tabs[0]);
        expect(columns(fields)).toEqual(expect.arrayContaining(["Value", "Name"]));
        expect(fields.every((field) => field.selectionColumn)).toBe(true);
        const order = fields.map((field) => field.seqNoSelection || Infinity);
        expect(order).toEqual([...order].sort((a, b) => a - b));
        expect(more.length).toBeGreaterThan(0);
        expect(more.some((field) => field.selectionColumn)).toBe(false);
    });

    it("offers search and table lookups, and leaves out AD_Client_ID", () => {
        const { fields, more } = findFields(salesOrder().tabs[0]);
        expect(columns(fields)).toContain("C_BPartner_ID");
        expect(columns([...fields, ...more])).not.toContain("AD_Client_ID");
    });

    it("falls back to the well known columns when a tab has no selection columns", () => {
        const tab = businessPartner().tabs[0];
        const plain = { ...tab, fields: tab.fields.map((field) => ({ ...field, selectionColumn: false })) };
        expect(columns(findFields(plain).fields)).toEqual(expect.arrayContaining(["Value", "Name"]));
        expect(columns(findFields(plain).fields).every((name) =>
            ["Value", "Name", "DocumentNo", "Description"].includes(name))).toBe(true);
    });
});

describe("findFilter", () => {
    const order = salesOrder().tabs[0];
    const field = (name: string) => order.fields.find((candidate) => candidate.columnName === name)!;

    it("matches text from the start, ignoring case, keeping a typed % as a wildcard", () => {
        expect(findFilter([field("DocumentNo"), field("Description")],
            { DocumentNo: { from: " 29%61 " }, Description: { from: "" } }))
            .toBe("startswith(tolower(DocumentNo),'29%61')");
    });

    it("sends a quote as a one-character wildcard, as the server can't escape one", () => {
        expect(findFilter([field("Description")], { Description: { from: "O'Neill" } }))
            .toBe("startswith(tolower(Description),'o_neill')");
    });

    it("matches a lookup on the chosen record's key", () => {
        expect(findFilter([field("C_BPartner_ID")],
            { C_BPartner_ID: { from: "118", choice: { id: 118, identifier: "Joe Block" } } }))
            .toBe("C_BPartner_ID eq 118");
        expect(findFilter([field("C_BPartner_ID")], { C_BPartner_ID: { from: "" } })).toBeUndefined();
    });

    it("matches a number exactly, or a range", () => {
        expect(findFilter([field("GrandTotal")], { GrandTotal: { from: "1,000.5" } }, "en-GB"))
            .toBe("GrandTotal eq 1000.5");
        expect(findFilter([field("GrandTotal")], { GrandTotal: { from: "10", to: "20" } }, "en-GB"))
            .toBe("GrandTotal ge 10 and GrandTotal le 20");
        expect(findFilter([field("GrandTotal")], { GrandTotal: { from: "", to: "20" } }, "en-GB"))
            .toBe("GrandTotal le 20");
    });

    it("matches a whole day, or a range of days", () => {
        expect(findFilter([field("DateOrdered")], { DateOrdered: { from: "2026-11-30" } }))
            .toBe("DateOrdered ge '2026-11-30' and DateOrdered lt '2026-12-01'");
        expect(findFilter([field("DateOrdered")], { DateOrdered: { from: "2026-11-01", to: "2026-11-30" } }))
            .toBe("DateOrdered ge '2026-11-01' and DateOrdered lt '2026-12-01'");
    });

    it("matches yes or no, and a list value", () => {
        expect(findFilter([field("IsDelivered"), field("DeliveryViaRule")],
            { IsDelivered: { from: "N" }, DeliveryViaRule: { from: "P" } }))
            .toBe("IsDelivered eq false and DeliveryViaRule eq 'P'");
    });

    it("is undefined when nothing is filled in", () => {
        expect(findFilter([field("DocumentNo")], { DocumentNo: { from: " " } })).toBeUndefined();
    });
});

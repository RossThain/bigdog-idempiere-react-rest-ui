import {describe, expect, it} from "vitest";
import {toJsonValues, toRecordPage} from "./windowRecords";

describe("toRecordPage", () => {
    it("reads a page of window records, with lookups and the key under its name", () => {
        const page = toRecordPage({
            "page-count": 35, "page-size": 100, "page-number": 1, "row-count": 3403,
            "window-records": [{
                id: 1000100, uid: "d04b", slug: "business-partner", Value: "JoeBlock", IsCustomer: true,
                C_BP_Group_ID: { propertyLabel: "Business Partner Group", id: 1000001, identifier: "Standard", "model-name": "c_bp_group" },
            }],
        }, "C_BPartner_ID");
        expect(page).toMatchObject({ rowCount: 3403, pageCount: 35, pageNo: 1, pageSize: 100, start: 100 });
        expect(page.records[0]).toEqual({
            id: 1000100, uid: "d04b",
            values: { Value: "JoeBlock", IsCustomer: true, C_BP_Group_ID: { id: 1000001, identifier: "Standard" }, C_BPartner_ID: 1000100 },
        });
    });

    it("reads a child tab's records", () => {
        const page = toRecordPage({ "row-count": 1, "childtab-records": [{ id: 7, Line: 10 }] }, "C_OrderLine_ID");
        expect(page.records[0].values).toEqual({ Line: 10, C_OrderLine_ID: 7 });
    });

    it("reads an empty answer as no records", () => {
        expect(toRecordPage({})).toEqual({ records: [], rowCount: 0, pageCount: 1, pageNo: 0, pageSize: 0, start: 0 });
    });
});

describe("toJsonValues", () => {
    it("sends a lookup by its id and everything else as it is", () => {
        expect(toJsonValues({ C_BPartner_ID: { id: 117, identifier: "Joe" }, PaymentRule: { id: "K", identifier: "Credit Card" },
            Name: "Joe", Qty: 2, IsActive: true, Description: null }))
            .toEqual({ C_BPartner_ID: 117, PaymentRule: "K", Name: "Joe", Qty: 2, IsActive: true, Description: null });
    });
});

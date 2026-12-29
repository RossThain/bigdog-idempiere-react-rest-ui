import {describe, expect, it} from "vitest";
import {newRequestValues, requestFilter} from "./recordRequests";

describe("record requests", () => {
    it("finds an order's requests by the record and by their order", () => {
        expect(requestFilter(259, "C_Order", 1000)).toBe("(AD_Table_ID eq 259 and Record_ID eq 1000) or C_Order_ID eq 1000");
    });

    it("finds a product's requests by the record only when the table has no column of its own", () => {
        expect(requestFilter(100, "AD_Table", 5)).toBe("(AD_Table_ID eq 100 and Record_ID eq 5)");
    });

    it("starts a new request for an order with its table, record, business partner and order", () => {
        const partner = { id: 117, identifier: "Joe" };
        expect(newRequestValues(259, "C_Order", 1000, "1000", { C_BPartner_ID: partner })).toEqual({
            AD_Table_ID: { id: 259, identifier: "C_Order" }, Record_ID: 1000, C_BPartner_ID: partner,
            C_Order_ID: { id: 1000, identifier: "1000" },
        });
    });
});

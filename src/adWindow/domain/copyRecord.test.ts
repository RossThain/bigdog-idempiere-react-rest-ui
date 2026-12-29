import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import {copiedValues} from "./copyRecord";

describe("copiedValues", () => {
    it("copies an order's business partner and organization, not its key, number, status or type", () => {
        const tab = salesOrder().tabs[0];
        const copied = copiedValues(tab, {
            C_Order_ID: 1000, DocumentNo: "1000", DocStatus: "CO", AD_Client_ID: 11, AD_Org_ID: 11,
            C_BPartner_ID: { id: 117, identifier: "Joe" }, C_DocType_ID: 132, C_DocTypeTarget_ID: 132, Processed: true,
        });
        expect(copied).toEqual({ AD_Org_ID: 11, C_BPartner_ID: { id: 117, identifier: "Joe" }, C_DocTypeTarget_ID: 132 });
    });
});

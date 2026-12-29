import {describe, expect, it} from "vitest";
import type {TabDefinition} from "../../rest/types";
import {isSalesMovement, transactionCriteria, transactionFilter, transactionSource} from "./transactions";

const tab = { fields: ["AD_Org_ID", "M_Locator_ID", "MovementDate", "M_Product_ID", "MovementType", "M_InOutLine_ID", "M_MovementLine_ID"]
    .map((columnName, id) => ({ id, columnName, name: columnName })) } as TabDefinition;

describe("transactionCriteria", () => {
    it("asks for what ZK's form does, in its order", () => {
        expect(transactionCriteria(tab).map((field) => field.columnName))
            .toEqual(["AD_Org_ID", "MovementType", "DateFrom", "M_Locator_ID", "M_Product_ID", "DateTo"]);
    });

    it("gives each criterion its own id", () => {
        expect(new Set(transactionCriteria(tab).map((field) => field.id)).size).toBe(6);
    });
});

describe("transactionFilter", () => {
    it("is undefined with nothing filled in", () => {
        expect(transactionFilter({ AD_Org_ID: null, DateFrom: "" })).toBeUndefined();
    });

    it("joins what is filled in", () => {
        expect(transactionFilter({
            AD_Org_ID: { id: 11, identifier: "HQ" }, MovementType: { id: "C-", identifier: "Customer Shipment" },
            DateFrom: "2003-01-01", DateTo: "2003-12-31",
        })).toBe("AD_Org_ID eq 11 and MovementType eq 'C-' and MovementDate ge '2003-01-01' and MovementDate le '2003-12-31'");
    });

    it("keeps organization *, whose id is 0", () => {
        expect(transactionFilter({ AD_Org_ID: { id: 0, identifier: "*" } })).toBe("AD_Org_ID eq 0");
    });
});

describe("zoom", () => {
    it("goes to the line the transaction has", () => {
        expect(transactionSource(tab, { M_InOutLine_ID: null, M_MovementLine_ID: { id: 5, identifier: "10" } })?.columnName)
            .toBe("M_MovementLine_ID");
        expect(transactionSource(tab, {})).toBeUndefined();
    });

    it("knows a customer's movement", () => {
        expect(isSalesMovement({ MovementType: { id: "C-", identifier: "" } })).toBe(true);
        expect(isSalesMovement({ MovementType: { id: "V+", identifier: "" } })).toBe(false);
    });
});

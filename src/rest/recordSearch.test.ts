import {describe, expect, it} from "vitest";
import {definitionsFor, searchFilter, type SearchDefinition} from "./recordSearch";

const order: SearchDefinition = {
    id: 1, name: "Order Search", transactionCode: "O", dataType: "S", tableId: 259, tableName: "C_Order",
    columnName: "DocumentNo", windows: [
        { windowId: 143, windowName: "Sales Order", isSOTrx: true, soTrx: { column: "IsSOTrx", value: true } },
        { windowId: 181, windowName: "Purchase Order", isSOTrx: false, soTrx: { column: "IsSOTrx", value: false } },
    ],
};
const partner: SearchDefinition = { ...order, id: 2, name: "Partner", transactionCode: undefined, tableName: "C_BPartner",
    columnName: "Value", windows: [{ windowId: 123, windowName: "Business Partner", isSOTrx: true }] };

describe("record search", () => {
    it("uses the definitions with the code typed, else those without one", () => {
        expect(definitionsFor([order, partner], "/o 3001")).toEqual({ definitions: [order], text: "3001" });
        expect(definitionsFor([order, partner], "brew")).toEqual({ definitions: [partner], text: "brew" });
    });

    it("matches text from its start, ignoring case, on the window's side", () => {
        expect(searchFilter(order, order.windows[1], "AB'c%"))
            .toBe("startswith(tolower(DocumentNo),'ab_c') and IsSOTrx eq false");
        expect(searchFilter(partner, partner.windows[0], "B06")).toBe("startswith(tolower(Value),'b06')");
    });

    it("matches a number by its digits, and nothing without any", () => {
        const numbered = { ...partner, dataType: "I" };
        expect(searchFilter(numbered, partner.windows[0], "no. 80001")).toBe("Value eq 80001");
        expect(searchFilter(numbered, partner.windows[0], "abc")).toBeUndefined();
    });
});

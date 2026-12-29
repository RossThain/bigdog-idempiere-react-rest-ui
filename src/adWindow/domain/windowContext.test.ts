import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import {recordContext, windowResolver} from "./windowContext";
import {createWindowState, setRecord} from "./windowState";

const order = {
    id: 1000,
    values: {
        C_Order_ID: 1000,
        DocumentNo: "1000",
        IsSOTrx: true,
        Processed: false,
        C_BPartner_ID: { id: 117, identifier: "Joe" },
        DocStatus: { id: "DR", identifier: "Drafted" },
        Description: null,
        // Not a field of the Order tab.
        NotAField: "x",
    },
};
const line = { id: 2000, values: { C_OrderLine_ID: 2000, C_Order_ID: 1000, Processed: true } };
const login = { "#AD_Client_ID": 11, "#ShowAcct": true };

const opened = () => setRecord(setRecord(createWindowState(salesOrder(), { OrderType: "SO" }), 0, order), 1, line);

describe("windowResolver", () => {
    it("reads the tab's record as iDempiere's context writes it", () => {
        const resolve = windowResolver(opened(), 0, login);
        expect(resolve("DocumentNo")).toBe("1000");
        expect(resolve("IsSOTrx")).toBe("Y");
        expect(resolve("Processed")).toBe("N");
        expect(resolve("C_BPartner_ID")).toBe("117");
        expect(resolve("DocStatus")).toBe("DR");
        expect(resolve("Description")).toBe("");
        expect(resolve("~DocumentNo")).toBe("1000");
        expect(resolve("Record_ID")).toBe("1000");
    });

    it("reads only columns the tab has a field for", () => {
        expect(windowResolver(opened(), 0, login)("NotAField")).toBe("");
    });

    it("reads the tabs above, then the values the window opened with", () => {
        const resolve = windowResolver(opened(), 1, login);
        // The line's own Processed comes first.
        expect(resolve("Processed")).toBe("Y");
        expect(resolve("DocStatus")).toBe("DR");
        expect(resolve("OrderType")).toBe("SO");
        expect(resolve("C_OrderLine_ID")).toBe("2000");
    });

    it("never reads a tab below or beside", () => {
        expect(windowResolver(opened(), 0, login)("C_OrderLine_ID")).toBe("");
    });

    it("reads one tab by number", () => {
        const resolve = windowResolver(opened(), 1, login);
        expect(resolve("0|Processed")).toBe("N");
        expect(resolve("1|Processed")).toBe("Y");
        expect(resolve("0|OrderType")).toBe("SO");
    });

    it("reads the login context for global names, and only there", () => {
        const resolve = windowResolver(opened(), 0, login);
        expect(resolve("#AD_Client_ID")).toBe("11");
        expect(resolve("#ShowAcct")).toBe("Y");
        expect(resolve("#AD_Org_ID")).toBe("");
        expect(resolve("AD_Client_ID")).toBe("");
    });

    it("gives the default for an empty value", () => {
        const resolve = windowResolver(opened(), 0, login);
        expect(resolve("Description:none")).toBe("none");
        expect(resolve("DocumentNo:none")).toBe("1000");
    });

    it("reads variables that need the server as empty", () => {
        const resolve = windowResolver(opened(), 0, login);
        expect(resolve("C_BPartner_ID.Value")).toBe("");
        expect(resolve("DateOrdered<yyyy>")).toBe("");
    });
});

describe("recordContext", () => {
    it("holds the window's values, the tabs above, then the tab's own record", () => {
        const context = recordContext(opened(), 1);
        expect(context.OrderType).toBe("SO");
        expect(context.DocumentNo).toBe("1000");
        expect(context.C_BPartner_ID).toBe("117");
        expect(context.C_OrderLine_ID).toBe("2000");
        expect(context.Processed).toBe("Y");
        expect(context.Record_ID).toBe(2000);
        expect(context.NotAField).toBeUndefined();
    });
});

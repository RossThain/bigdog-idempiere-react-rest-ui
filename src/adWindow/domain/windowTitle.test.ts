import {describe, expect, it} from "vitest";
import {parseTitleLogic, titleReferences, windowTitle} from "./windowTitle";
import {toReferencedValues} from "../../rest/models";

describe("windowTitle", () => {
    it("names the record by its document number", () => {
        expect(windowTitle({ windowName: "Sales Order", values: { DocumentNo: "111999", Description: "x" } }))
            .toBe("Sales Order: 111999");
    });

    it("shows a new record's preliminary number as it is", () => {
        expect(windowTitle({ windowName: "Sales Order", values: { DocumentNo: "<111999>" } })).toBe("Sales Order: <111999>");
    });

    it("joins the search key and name", () => {
        expect(windowTitle({ windowName: "Product", values: { Value: "P1", Name: "Pie" } })).toBe("Product: P1  Pie");
    });

    it("is the window's name alone with none of them", () => {
        expect(windowTitle({ windowName: "Sales Order", values: { DocumentNo: null } })).toBe("Sales Order");
    });

    it("starts with a star while unsaved", () => {
        expect(windowTitle({ windowName: "Sales Order", values: { DocumentNo: "<1>" }, unsaved: true })).toBe("*Sales Order: <1>");
        expect(windowTitle({ windowName: "Sales Order", values: {}, unsaved: true })).toBe("*Sales Order");
    });

    it("reads the title logic in place of the record's names", () => {
        const resolve = (name: string) => ({ Description: "Euro" } as Record<string, string>)[name];
        expect(windowTitle({ windowName: "Currency", values: { Name: "x" }, titleLogic: "@Description@", resolve }))
            .toBe("Currency: Euro");
    });

    it("is the window's name alone when the title logic reads as nothing", () => {
        expect(windowTitle({ windowName: "Currency", values: { Name: "x" }, titleLogic: "@Description@", resolve: () => "" }))
            .toBe("Currency");
    });
});

describe("parseTitleLogic", () => {
    it("puts each variable's value, nothing for an unknown one, and @ for @@", () => {
        expect(parseTitleLogic("@A@ - @B@ @@x", (name) => name === "A" ? "1" : undefined)).toBe("1 -  @x");
    });
});

describe("titleReferences", () => {
    it("finds the columns of referenced records", () => {
        expect(titleReferences("@AD_Window_ID<Name>@ @Name@")).toEqual([{ column: "AD_Window_ID", subColumn: "Name" }]);
    });
});

describe("toReferencedValues", () => {
    it("reads each expanded key's column, ignoring case", () => {
        const raw = { id: 5, AD_Window_ID: { id: 143, name: "Sales Order" }, C_Tax_ID: null };
        expect(toReferencedValues(raw, [{ column: "AD_Window_ID", subColumn: "Name" }, { column: "C_Tax_ID", subColumn: "Name" }]))
            .toEqual({ "AD_Window_ID<Name>": "Sales Order", "C_Tax_ID<Name>": null });
    });
});

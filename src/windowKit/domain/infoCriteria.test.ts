import {describe, expect, it} from "vitest";
import {toInfoDefinition} from "../../rest/info";
import {criteriaDefaults, criteriaResolver, missingCriteria, queryValueSearches, searchParameters, shownCriteria} from "./infoCriteria";

const definition = toInfoDefinition({ id: 1, slug: "bp-info", Name: "Business Partner Info" }, [
    { id: 10, ColumnName: "Name", Name: "Name", AD_Reference_ID: { id: 10, identifier: "String" },
        SeqNo: 20, SeqNoSelection: 0, IsQueryCriteria: true, IsDisplayed: true, QueryOperator: { id: "Like", identifier: "Like" } },
    { id: 11, ColumnName: "Value", Name: "Search Key", AD_Reference_ID: { id: 10, identifier: "String" },
        SeqNo: 10, SeqNoSelection: 0, IsQueryCriteria: true, IsDisplayed: true },
    { id: 12, ColumnName: "IsCustomer", Name: "Customer", AD_Reference_ID: { id: 17, identifier: "List" },
        SeqNo: 30, SeqNoSelection: 5, IsQueryCriteria: true, IsDisplayed: false, DisplayLogic: "@ShowCustomer@=Y" },
    { id: 13, ColumnName: "C_BPartner_Location_ID", Name: "Location", AD_Reference_ID: { id: 30, identifier: "Search" },
        SeqNo: 40, IsQueryCriteria: false, IsDisplayed: true },
    { id: 14, ColumnName: "Gone", Name: "Gone", SeqNo: 50, IsQueryCriteria: true, IsDisplayed: true, IsActive: false },
]);

describe("toInfoDefinition", () => {
    it("orders criteria by SeqNoSelection, those without first, and columns by SeqNo", () => {
        expect(definition.criteria.map((column) => column.columnName)).toEqual(["Value", "Name", "IsCustomer"]);
        expect(definition.columns.map((column) => column.columnName)).toEqual(["Value", "Name", "C_BPartner_Location_ID"]);
        expect(definition.criteria[1].queryOperator).toBe("Like");
    });
});

describe("info criteria", () => {
    it("shows a criterion as its display logic reads the values and context", () => {
        const shown = (values: Record<string, string>, context: Record<string, string>) =>
            shownCriteria(definition.criteria, criteriaResolver(values, context)).map((column) => column.columnName);
        expect(shown({}, {})).toEqual(["Value", "Name"]);
        expect(shown({}, { ShowCustomer: "Y" })).toEqual(["Value", "Name", "IsCustomer"]);
    });

    it("sends the filled criteria, a lookup by its id", () => {
        expect(searchParameters(definition.criteria, { Name: "Tor", Value: "", IsCustomer: { id: "Y", identifier: "Yes" } }))
            .toEqual({ Name: "Tor", IsCustomer: "Y" });
    });

    it("sends a yes/no as Y or N, and nothing for empty criteria", () => {
        expect(searchParameters(definition.criteria, { IsCustomer: true })).toEqual({ IsCustomer: "Y" });
        expect(searchParameters(definition.criteria, { IsCustomer: false })).toEqual({ IsCustomer: "N" });
        expect(searchParameters(definition.criteria, { Name: "", Value: null })).toEqual({});
    });

    it("finds the mandatory criteria left empty", () => {
        const criteria = definition.criteria.map((column) => ({ ...column, mandatory: column.columnName !== "Name" }));
        const missing = (values: Record<string, string>) => missingCriteria(criteria, values).map((column) => column.columnName);
        expect(missing({ Name: "Tor", Value: "" })).toEqual(["Value", "IsCustomer"]);
        expect(missing({ IsCustomer: "Y", Value: "T" })).toEqual([]);
    });

    it("reads the opening record before the login context", () => {
        const resolve = criteriaResolver({}, { IsSOTrx: "N", "#AD_Org_ID": 11 }, (name) => name === "IsSOTrx" ? "Y" : undefined);
        expect(resolve("IsSOTrx")).toBe("Y");
        expect(resolve("#AD_Org_ID")).toBe("11");
    });
});

describe("criteriaDefaults", () => {
    const { criteria } = toInfoDefinition({ id: 2, slug: "order-info" }, [
        { id: 1, ColumnName: "IsSOTrx", AD_Reference_ID: { id: 20, identifier: "" }, IsQueryCriteria: true, DefaultValue: "@IsSOTrx:Y@" },
        { id: 2, ColumnName: "C_BPartner_ID", AD_Reference_ID: { id: 30, identifier: "" }, IsQueryCriteria: true, DefaultValue: "@C_BPartner_ID@" },
        { id: 3, ColumnName: "IsPaid", AD_Reference_ID: { id: 20, identifier: "" }, IsQueryCriteria: true, DefaultValue: "@SQL=SELECT 'Y'@" },
        { id: 4, ColumnName: "DocumentNo", AD_Reference_ID: { id: 10, identifier: "" }, IsQueryCriteria: true, DefaultValue: "80" },
    ]);

    it("takes a variable's own default when nothing has it, and leaves lookups and SQL empty", () => {
        expect(criteriaDefaults(criteria, { C_BPartner_ID: 118 })).toEqual({ IsSOTrx: true, DocumentNo: "80" });
    });

    it("reads the record it is opened from first", () => {
        expect(criteriaDefaults(criteria, {}, (name) => name === "IsSOTrx" ? "N" : "")).toEqual({ IsSOTrx: false, DocumentNo: "80" });
    });
});

describe("queryValueSearches", () => {
    const criteria = definition.criteria.map((column) => ({ ...column, identifier: column.columnName !== "IsCustomer" }));

    it("tries the text in each identifier criterion, in order, and leaves it in the first criterion", () => {
        expect(queryValueSearches(criteria, "tor", ["Name"])).toEqual({
            searches: [{ Value: "tor" }, { Name: "tor" }],
            fallback: { Value: "tor" },
        });
    });

    it("first splits text with the separator over the field's display columns", () => {
        expect(queryValueSearches(criteria, "A001_Allans", ["Value", "Name"]).searches[0])
            .toEqual({ Value: "A001", Name: "Allans" });
        // A display column the info window has no identifier for is skipped.
        expect(queryValueSearches(criteria, "x_y", ["Phone", "Name"]).searches[0]).toEqual({ Name: "y" });
        expect(queryValueSearches(criteria, "x_y", ["Phone"]).searches).toEqual([{ Value: "x_y" }, { Name: "x_y" }]);
    });
});

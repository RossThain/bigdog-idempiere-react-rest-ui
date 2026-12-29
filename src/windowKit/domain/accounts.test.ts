import {describe, expect, it} from "vitest";
import {accountElements, combinationFilter, elementIds, missingElements, typedFilter} from "./accounts";

const elements = accountElements({ id: 101, name: "US", hasAlias: true, elements: [
    { type: "OO", name: "Organization", mandatory: false }, { type: "AC", name: "Account", mandatory: true },
    { type: "PR", name: "Product", mandatory: false }, { type: "X1", name: "Unknown", mandatory: false }] });
const values = { AD_Org_ID: { id: 0, identifier: "*" }, Account_ID: { id: 781, identifier: "51300" }, Alias: "", Combination: "hq-5%" };

describe("account combinations", () => {
    it("asks for the schema's elements, the organization and account always", () => {
        expect(elements.map(({ columnName, mandatory }) => [columnName, mandatory]))
            .toEqual([["AD_Org_ID", true], ["Account_ID", true], ["M_Product_ID", false]]);
        expect(missingElements(elements, { AD_Org_ID: values.AD_Org_ID }).map(({ name }) => name)).toEqual(["Account"]);
    });

    it("keeps organization 0, and an element left empty as none", () => {
        expect(elementIds(elements, values)).toEqual({ AD_Org_ID: 0, Account_ID: 781, M_Product_ID: null });
    });

    it("finds by what is filled in", () => {
        expect(combinationFilter(101, elements, values))
            .toBe("C_AcctSchema_ID eq 101 and startswith(tolower(Combination),'hq-5') and AD_Org_ID eq 0 and Account_ID eq 781");
        expect(typedFilter(101, "HQ-1"))
            .toBe("C_AcctSchema_ID eq 101 and (startswith(tolower(Alias),'hq-1') or startswith(tolower(Combination),'hq-1'))");
    });
});

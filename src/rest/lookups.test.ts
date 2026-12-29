import {describe, expect, it} from "vitest";
import {lookupFilter, ruleVariables, toLookupChoices, type LookupSource} from "./lookups";

const partner: LookupSource = {
    tableId: 291,
    tableName: "C_BPartner",
    keyColumn: "C_BPartner_ID",
    displayColumns: [{ name: "Value", text: true }, { name: "Name", text: true }, { name: "C_BP_Group_ID", text: false }],
    whereFilter: "",
    orderBy: ["Value"],
};

describe("lookupFilter", () => {
    it("matches the start of any text display column, active records only", () => {
        expect(lookupFilter(partner, " O'Ne ")).toBe(
            "(startswith(tolower(Value),'o_ne') or startswith(tolower(Name),'o_ne')) and IsActive eq true");
        expect(lookupFilter(partner)).toBe("IsActive eq true");
    });
});

it("names a choice from its display columns joined with _, as an identifier", () => {
    expect(toLookupChoices(partner, {
        records: [{ id: 5, Value: "AB1", Name: "Annie", C_BP_Group_ID: { id: 3, identifier: "Retail" } }],
    })).toEqual([{ id: 5, name: "AB1_Annie_Retail" }]);
});

it("finds the variables a validation rule uses", () => {
    expect(ruleVariables("C_BPartner_Location.C_BPartner_ID=@C_BPartner_ID@ AND AD_Org_ID IN (0,@#AD_Org_ID@) AND x='@IsSOTrx:Y@'"))
        .toEqual(["C_BPartner_ID", "#AD_Org_ID", "IsSOTrx"]);
});

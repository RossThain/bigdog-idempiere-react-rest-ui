import {describe, expect, it} from "vitest";
import {clientFilter, whereClauseFilter} from "./whereClause";

describe("whereClauseFilter", () => {
    it.each([
        ["", "C_DocType", ""],
        ["C_DocType.AD_Client_ID=@#AD_Client_ID@", "C_DocType", "AD_Client_ID eq @#AD_Client_ID@"],
        ["AD_Org.IsSummary='N' AND AD_Org_ID <> 0", "AD_Org", "IsSummary eq false and AD_Org_ID neq 0"],
        ["AD_Reference.ValidationType in ('T','L')", "AD_Reference", "ValidationType in ('T','L')"],
        ["(AD_Role.RoleType IS NULL OR AD_Role.RoleType = 'WS')", "AD_Role", "(RoleType eq null or RoleType eq 'WS')"],
        ["C_ElementValue.IsSummary<>'Y'", "C_ElementValue", "IsSummary neq true"],
        ["C_Order.PriorityRule='Y'", "C_Order", "PriorityRule eq 'Y'"],
        ["AD_Process.JasperReport IS NOT NULL", "AD_Process", "JasperReport neq null"],
    ])("translates %s", (clause, table, filter) => {
        expect(whereClauseFilter(clause, table, ["IsSummary"])).toBe(filter);
    });

    it.each([
        "EXISTS (SELECT * FROM C_BPartner bp WHERE AD_User.C_BPartner_ID=bp.C_BPartner_ID)",
        "AD_User.IsActive='Y' AND AD_User.C_BPartner_ID IN (SELECT C_BPartner_ID FROM C_BPartner)",
        "AD_User.Created <= SYSDATE",
        "AD_User.C_BPartner_ID=@C_BPartner_ID@",
        "C_BPartner.IsSalesRep='Y'",
        "AD_User.IsActive='Y' /* note */",
        "AD_User.Name='it''s'",
        "AD_User.Name LIKE 'A%'",
        "AD_User.IsActive='Y' AND",
        "(AD_User.IsActive='Y'",
        "NOT AD_User.IsActive='Y'",
    ])("refuses the whole of %s", (clause) => {
        expect(whereClauseFilter(clause, "AD_User")).toBeUndefined();
    });

    it("puts the login client in", () => {
        expect(clientFilter("AD_Client_ID eq @#AD_Client_ID@", 11)).toBe("AD_Client_ID eq 11");
    });
});

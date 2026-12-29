import {describe, expect, it} from "vitest";
import {evaluateLogic, isSqlLogic} from "./logicEvaluator";

const evaluate = (logic: string, values: Record<string, string> = {}) =>
    evaluateLogic(logic, (name) => values[name]);

describe("evaluateLogic", () => {
    it("compares a variable with quoted, double-quoted or plain text", () => {
        expect(evaluate("@IsSOTrx@='Y'", { IsSOTrx: "Y" })).toBe(true);
        expect(evaluate("@IsSOTrx@='Y'", { IsSOTrx: "N" })).toBe(false);
        expect(evaluate('@IsSOTrx@="Y"', { IsSOTrx: "Y" })).toBe(true);
        expect(evaluate("@IsSOTrx@=Y", { IsSOTrx: "Y" })).toBe(true);
        expect(evaluate("@IsSOTrx@!Y", { IsSOTrx: "Y" })).toBe(false);
        expect(evaluate("@IsSOTrx@^Y", { IsSOTrx: "N" })).toBe(true);
    });

    it("matches a value against a list", () => {
        expect(evaluate("@DocStatus@=DR,IP", { DocStatus: "IP" })).toBe(true);
        expect(evaluate("@DocStatus@=DR,IP", { DocStatus: "CO" })).toBe(false);
        expect(evaluate("@DocStatus@='DR','IP'", { DocStatus: "DR" })).toBe(true);
        expect(evaluate('@DocStatus@="DR","IP"', { DocStatus: "CO" })).toBe(false);
        expect(evaluate("@DocStatus@!DR,IP", { DocStatus: "CO" })).toBe(true);
    });

    it("compares a number variable with a list as text, as iDempiere does", () => {
        // The variable turns into the number 1, which only equals the text "1,2" as text.
        expect(evaluate("@C_DocType_ID@=1,2", { C_DocType_ID: "1" })).toBe(false);
    });

    it("reads & and | left to right, with no precedence between them", () => {
        const values = { A: "Y", B: "N", C: "N" };
        expect(evaluate("@A@=Y | @B@=Y & @C@=Y", values)).toBe(false);
        expect(evaluate("@A@=Y | (@B@=Y & @C@=Y)", values)).toBe(true);
    });

    it("stops at the left side when it decides", () => {
        // The right side isn't a condition, which would make the logic malformed.
        expect(evaluate("@A@=N & @B@", { A: "Y" })).toBe(false);
        expect(evaluate("@A@=Y | @B@", { A: "Y" })).toBe(true);
        expect(evaluate("@A@=Y & @B@", { A: "Y" })).toBe(false);
    });

    it("reads an empty id as 0", () => {
        expect(evaluate("@C_BPartner_ID@=0")).toBe(true);
        expect(evaluate("@C_BPartner_ID@!0", { C_BPartner_ID: "117" })).toBe(true);
        expect(evaluate("@Link_Order_ID:0@>0")).toBe(false);
    });

    it("treats blank text as null", () => {
        expect(evaluate('@Description@!""', { Description: "" })).toBe(false);
        expect(evaluate('@Description@!""', { Description: "text" })).toBe(true);
        expect(evaluate("@Description@=''")).toBe(true);
        expect(evaluate("@Qty@>0")).toBe(false);
    });

    it("compares numbers as numbers", () => {
        expect(evaluate("@Qty@>10", { Qty: "9.5" })).toBe(false);
        expect(evaluate("@Qty@>=10", { Qty: "10.00" })).toBe(true);
        expect(evaluate("@Qty@=10", { Qty: "10.0" })).toBe(true);
        expect(evaluate("@Qty@<-1", { Qty: "-2" })).toBe(true);
        expect(evaluate("@Qty@<=@Max@", { Qty: "3", Max: "12" })).toBe(true);
    });

    it("compares text with text, and a number with text as text", () => {
        expect(evaluate("@Name@>Apple", { Name: "Banana" })).toBe(true);
        expect(evaluate("@Value@=1.50", { Value: "1.50" })).toBe(true);
        expect(evaluate("@Name@=1.50", { Name: "1.5x" })).toBe(false);
    });

    it("compares variables with each other", () => {
        expect(evaluate("@C_Currency_ID@!@$C_Currency_ID@", { C_Currency_ID: "102", $C_Currency_ID: "102" })).toBe(false);
        expect(evaluate("@C_Currency_ID@!@$C_Currency_ID@", { C_Currency_ID: "100", $C_Currency_ID: "102" })).toBe(true);
    });

    it("compares timestamps", () => {
        const values = { DateOrdered: "2026-12-07T10:00:00Z" };
        expect(evaluate("@DateOrdered@>'2026-01-01 00:00:00'", values)).toBe(true);
        expect(evaluate("@DateOrdered@<'2026-01-01 00:00:00'", values)).toBe(false);
    });

    it("matches a regular expression against the whole value", () => {
        expect(evaluate("@Name@~'A.*'", { Name: "Apple" })).toBe(true);
        expect(evaluate("@Name@~'p.*'", { Name: "Apple" })).toBe(false);
    });

    it("negates what directly follows $!", () => {
        expect(evaluate("$!(@IsSOTrx@=Y)", { IsSOTrx: "N" })).toBe(true);
        expect(evaluate("$!(@IsSOTrx@=Y)", { IsSOTrx: "Y" })).toBe(false);
        // $! takes only @IsSOTrx@, which isn't a condition.
        expect(evaluate("$!@IsSOTrx@=Y", { IsSOTrx: "N" })).toBe(false);
    });

    it("takes true and false", () => {
        expect(evaluate("true")).toBe(true);
        expect(evaluate("false | true")).toBe(true);
    });

    it("is false for malformed logic", () => {
        expect(evaluate("@IsSOTrx@=")).toBe(false);
        expect(evaluate("@IsSOTrx@", { IsSOTrx: "Y" })).toBe(false);
        expect(evaluate("(@IsSOTrx@=Y", { IsSOTrx: "Y" })).toBe(false);
        expect(evaluate("@A@=Y @B@=Y", { A: "Y", B: "Y" })).toBe(false);
        expect(evaluate("@Name@~'('", { Name: "(" })).toBe(false);
    });

    it("ignores spaces", () => {
        expect(evaluate("  @A@ = 'Y'  &  @B@ = N ", { A: "Y", B: "N" })).toBe(true);
    });
});

describe("isSqlLogic", () => {
    it("spots logic that needs the server", () => {
        expect(isSqlLogic("@SQL=SELECT 1 FROM Dual")).toBe(true);
        expect(isSqlLogic("@IsSOTrx@=Y")).toBe(false);
    });
});

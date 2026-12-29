import {describe, expect, it} from "vitest";
import {invoiceGenerate, transactionValue} from "../../fixtures/processes";
import {toProcessResult} from "./process";

describe("toProcessDefinition", () => {
    it("reads the process and its parameters in order, by column name", () => {
        const process = invoiceGenerate();
        expect(process).toMatchObject({ id: 119, slug: "c_invoice_generate", name: "Generate Invoices", isReport: false });
        expect(process.parameters.map((parameter) => parameter.columnName)).toEqual([
            "DateInvoiced", "AD_Org_ID", "C_Order_ID", "C_BPartner_ID", "DocAction", "ConsolidateDocument",
            "MinimumAmt",
        ]);
    });

    it("makes each parameter a shown, editable field with its reference, rule and default", () => {
        const [date, org, order] = invoiceGenerate().parameters;
        expect(date).toMatchObject({ id: 142, displayType: 15, defaultValue: "@#Date@", mandatory: false, range: false,
            displayed: true, readOnly: false });
        expect(org).toMatchObject({ displayType: 18, referenceValueId: 130, mandatory: true, defaultValue: "@#AD_Org_ID@" });
        expect(order).toMatchObject({ displayType: 30, validationRuleId: 134 });
    });

    it("reads a report and its range parameters", () => {
        const report = transactionValue();
        expect(report.isReport).toBe(true);
        expect(report.parameters.filter((parameter) => parameter.range).map((parameter) => parameter.columnName))
            .toEqual(["MovementDate", "Value"]);
    });
});

describe("toProcessResult", () => {
    it("reads the summary, the log and a report's PDF", () => {
        const result = toProcessResult({
            AD_PInstance_ID: 22257366, process: "rv_m_transaction", summary: "Report", isError: false,
            reportFile: "JVBERi0=", reportFileName: "Product_Transaction_Value.pdf", reportFileLength: 5,
            logs: [{ date: "2026-12-08", number: 3, msg: "Created" }, { msg: "Done" }],
        });
        expect(result).toEqual({
            instanceId: 22257366, summary: "Report", isError: false,
            logs: [{ date: "2026-12-08", number: 3, message: "Created" }, { date: undefined, number: undefined, message: "Done" }],
            report: { name: "Product_Transaction_Value.pdf", content: "JVBERi0=", base64: true },
            export: undefined,
        });
    });

    it("keeps a JSON export as text", () => {
        const result = toProcessResult({ summary: "", isError: true, exportFile: { a: 1 }, exportFileName: "out.json" });
        expect(result.isError).toBe(true);
        expect(result.export).toEqual({ name: "out.json", content: "{\"a\":1}", base64: false });
    });
});

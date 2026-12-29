import {describe, expect, it} from "vitest";
import {invoiceGenerate, transactionValue} from "../../../fixtures/processes";
import type {ProcessParameter} from "../../rest/types";
import {missingParameters, parameterDefaults, parameterResolver, parameterStates, runParameters, startsAtOnce, todayText, toName} from "./parameterValues";

const LOGIN = { "#AD_Org_ID": 1000006, "#AD_Client_ID": 1000006 };
const TODAY = "2026-12-08";

const parameter = (overrides: Partial<ProcessParameter>): ProcessParameter =>
    ({ ...invoiceGenerate().parameters[0], ...overrides });

describe("parameterDefaults", () => {
    it("reads the login context, and today for @#Date@", () => {
        const values = parameterDefaults(invoiceGenerate().parameters, LOGIN, TODAY);
        expect(values.DateInvoiced).toBe(TODAY);
        expect(values.AD_Org_ID).toEqual({ id: 1000006, identifier: "" });
    });

    it("takes the first of ;-separated defaults that has a value", () => {
        const values = parameterDefaults([parameter({ columnName: "Name", displayType: 10, defaultValue: "@Missing@;'Plain'" })],
            LOGIN, TODAY);
        expect(values.Name).toBe("Plain");
    });

    it("reads an earlier parameter, and leaves SQL defaults empty", () => {
        const values = parameterDefaults([
            parameter({ columnName: "A", displayType: 11, defaultValue: "5" }),
            parameter({ columnName: "B", displayType: 11, defaultValue: "@A@" }),
            parameter({ columnName: "C", displayType: 11, defaultValue: "@SQL=SELECT 1 FROM Dual" }),
        ], LOGIN, TODAY);
        expect(values).toEqual({ A: 5, B: 5 });
    });

    it("gives a range its upper default", () => {
        const values = parameterDefaults([parameter({ range: true, defaultValue: "2026-01-01", defaultValueTo: "@#Date@" })],
            LOGIN, TODAY);
        expect(values).toEqual({ DateInvoiced: "2026-01-01", [toName("DateInvoiced")]: TODAY });
    });

    it("takes a preference over the default, the nearest to where the process opened", () => {
        const parameters = [parameter({ columnName: "Name", displayType: 10, defaultValue: "Plain" })];
        const preference = (value: string, windowId?: number, processId?: number) => ({ attribute: "Name", value, windowId, processId });
        const everywhere = preference("all");
        expect(parameterDefaults(parameters, LOGIN, TODAY, [everywhere]).Name).toBe("all");
        expect(parameterDefaults(parameters, LOGIN, TODAY, [preference("process", undefined, 125), everywhere], 143).Name).toBe("process");
        expect(parameterDefaults(parameters, LOGIN, TODAY, [everywhere, preference("window", 143)], 143).Name).toBe("window");
        expect(parameterDefaults(parameters, LOGIN, TODAY, [preference("window", 143)]).Name).toBe("Plain");
    });

    it("reads yes/no and list defaults", () => {
        const values = parameterDefaults([
            parameter({ columnName: "IsX", displayType: 20, defaultValue: "Y" }),
            parameter({ columnName: "DocAction", displayType: 17, defaultValue: "CO" }),
        ], LOGIN, TODAY);
        expect(values).toEqual({ IsX: true, DocAction: { id: "CO", identifier: "" } });
    });
});

describe("parameterResolver", () => {
    it("reads the parameters, then the context, with a value for when empty", () => {
        const resolve = parameterResolver({ C_BPartner_ID: { id: 5, identifier: "Joe" } }, LOGIN, TODAY);
        expect(resolve("C_BPartner_ID")).toBe("5");
        expect(resolve("#AD_Org_ID")).toBe("1000006");
        expect(resolve("Missing:7")).toBe("7");
    });
});

describe("parameterStates and missingParameters", () => {
    it("marks mandatory parameters, both ends of a range, and not server-filled names", () => {
        const parameters = [
            parameter({ columnName: "Value", mandatory: true }),
            parameter({ columnName: "MovementDate", mandatory: true, range: true }),
        ];
        const resolve = parameterResolver({}, LOGIN, TODAY);
        const states = parameterStates(parameters, resolve);
        expect(states.Value.mandatory).toBe(true);
        expect(missingParameters(parameters, { MovementDate: TODAY }, states)).toEqual(["Value", toName("MovementDate")]);
    });

    it("hides a parameter by its display logic", () => {
        const parameters = [parameter({ columnName: "B", displayLogic: "@A@=Y" })];
        expect(parameterStates(parameters, parameterResolver({ A: false }, LOGIN, TODAY)).B.displayed).toBe(false);
        expect(parameterStates(parameters, parameterResolver({ A: true }, LOGIN, TODAY)).B.displayed).toBe(true);
    });
});

describe("runParameters", () => {
    it("sends lookups by id, a range's upper value as _to, and leaves empty ones out", () => {
        const parameters = transactionValue().parameters;
        const sent = runParameters(parameters, {
            MovementDate: "2026-11-01", [toName("MovementDate")]: "2026-12-08",
            C_BPartner_ID: { id: 7, identifier: "Joe" }, Value: "",
        });
        expect(sent).toEqual({ MovementDate: "2026-11-01", MovementDate_to: "2026-12-08", C_BPartner_ID: 7 });
    });
});

describe("startsAtOnce", () => {
    const noParameters = { ...invoiceGenerate(), parameters: [] };
    it("starts a process with nothing to ask when asked to, or when it shows no help", () => {
        expect(startsAtOnce(noParameters, {}, {}, "2026-12-08", false)).toBe(false);
        expect(startsAtOnce(noParameters, {}, {}, "2026-12-08", true)).toBe(true);
        expect(startsAtOnce({ ...noParameters, showHelp: "N" }, {}, {}, "2026-12-08", false)).toBe(true);
        expect(startsAtOnce(invoiceGenerate(), {}, {}, "2026-12-08", true)).toBe(false);
    });

    it("runs silently only when the defaults fill every mandatory parameter", () => {
        const silent = (defaultValue: string) => ({ ...noParameters, showHelp: "S",
            parameters: [parameter({ columnName: "Name", displayType: 10, displayLogic: "", mandatory: true, defaultValue })] });
        const opens = (defaultValue: string) => {
            const definition = silent(defaultValue);
            return startsAtOnce(definition, parameterDefaults(definition.parameters, LOGIN, TODAY), LOGIN, TODAY, false);
        };
        expect(opens("'Joe'")).toBe(true);
        expect(opens("")).toBe(false);
    });

    it("never runs a process that opens a form", () => {
        expect(startsAtOnce({ ...noParameters, formId: 5 }, {}, {}, "2026-12-08", true)).toBe(false);
    });
});

describe("todayText", () => {
    it("is the local date", () => {
        expect(todayText(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
    });
});

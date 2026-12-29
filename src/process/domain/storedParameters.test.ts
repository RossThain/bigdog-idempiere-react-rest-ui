import {describe, expect, it} from "vitest";
import {invoiceGenerate} from "../../../fixtures/processes";
import type {StoredRun} from "../../rest/processRuns";
import {DISPLAY_TYPE, type ProcessParameter} from "../../rest/types";
import {toName} from "./parameterValues";
import {dayOf, offeredRuns, toStoredParameters, withStored} from "./storedParameters";

const parameter = (columnName: string, displayType: number, range = false): ProcessParameter =>
    ({ ...invoiceGenerate().parameters[0], columnName, displayType, range });

const PARAMETERS = [
    parameter("C_BPartner_ID", DISPLAY_TYPE.search), parameter("IsX", DISPLAY_TYPE.yesNo), parameter("DocAction", DISPLAY_TYPE.list),
    parameter("DateInvoiced", DISPLAY_TYPE.date, true), parameter("Qty", DISPLAY_TYPE.quantity, true), parameter("Name", DISPLAY_TYPE.string),
];
const VALUES = {
    C_BPartner_ID: { id: 118, identifier: "Joe Block" }, IsX: false, DocAction: { id: "CO", identifier: "Complete" },
    DateInvoiced: "2026-01-31", [toName("DateInvoiced")]: null, Qty: 5, [toName("Qty")]: 10, Name: null,
};

describe("a process's saved parameters", () => {
    it("are kept in the column for their kind, and the empty ones not at all", () => {
        const stored = toStoredParameters(PARAMETERS, VALUES, "en-US");
        expect(stored.map(({ name }) => name)).toEqual(["C_BPartner_ID", "IsX", "DocAction", "DateInvoiced", "Qty"]);
        expect(stored[0]).toEqual({ name: "C_BPartner_ID", number: 118, info: "Joe Block" });
        expect(stored[1]).toMatchObject({ text: "N" });
        expect(stored[2]).toMatchObject({ text: "CO" });
        expect(stored[4]).toMatchObject({ number: 5, numberTo: 10 });
    });

    it("come back as they were, a lookup by its id, and empty what wasn't saved", () => {
        const loaded = withStored(PARAMETERS, { Name: "typed since" }, {}, toStoredParameters(PARAMETERS, VALUES));
        expect(loaded).toEqual({ ...VALUES, C_BPartner_ID: { id: 118, identifier: "" }, DocAction: { id: "CO", identifier: "" } });
    });

    it("leave a parameter that can't be changed as it is", () => {
        const states = { Name: { displayed: true, editable: false, mandatory: false } };
        expect(withStored(PARAMETERS, { Name: "fixed" }, states, []).Name).toBe("fixed");
    });

    it("take a server's 0 with no other value as none", () => {
        const loaded = withStored(PARAMETERS, {}, {}, [{ name: "Qty", number: 0, numberTo: 0 }]);
        expect(loaded.Qty).toBeNull();
    });
});

describe("dayOf", () => {
    it("reads the day that starts at a server in another time zone", () => {
        expect(dayOf("2026-01-30T22:30:00Z")).toBe("2026-01-31");
        expect(dayOf("2026-01-31T05:30:00Z")).toBe("2026-01-31");
    });
});

describe("offeredRuns", () => {
    const run = (id: number, number: number, name?: string): StoredRun =>
        ({ id, name, created: `run ${id}`, isSummary: false, parameters: [{ name: "Qty", number }] });
    it("gives the saved ones, then the last runs that differ, up to the count", () => {
        const offered = offeredRuns([run(1, 5, "Five")], [run(9, 5), run(8, 6), run(7, 6), run(6, 7), run(5, 8)], 2, false, (created) => created);
        expect(offered.map(({ label, lastRun }) => [label, lastRun])).toEqual([["Five", false], ["Last Run run 8", true], ["Last Run run 6", true]]);
    });
});

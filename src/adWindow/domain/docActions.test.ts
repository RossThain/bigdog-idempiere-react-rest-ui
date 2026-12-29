import {describe, expect, it} from "vitest";
import {validDocActions} from "./docActions";

describe("validDocActions", () => {
    it("offers complete, prepare and void for a draft", () => {
        expect(validDocActions({ tableName: "C_Order", docStatus: "DR", processing: false, orderType: "SO", isSOTrx: true }))
            .toEqual({ options: ["CO", "PR", "VO"], defaultAction: undefined });
    });

    it("prepares a prepay sales order first", () => {
        expect(validDocActions({ tableName: "C_Order", docStatus: "DR", processing: false, orderType: "OB", isSOTrx: true })
            .defaultAction).toBe("PR");
    });

    it("offers close, void and reactivate for a completed order", () => {
        expect(validDocActions({ tableName: "C_Order", docStatus: "CO", processing: false }).options)
            .toEqual(["CL", "VO", "RE"]);
    });

    it("offers reversals for a completed shipment, and unlock while processing", () => {
        expect(validDocActions({ tableName: "M_InOut", docStatus: "CO", processing: true }).options)
            .toEqual(["XL", "CL", "RC", "RA"]);
    });

    it("offers nothing for a closed or voided document", () => {
        expect(validDocActions({ tableName: "C_Order", docStatus: "CL", processing: false }).options).toEqual([]);
        expect(validDocActions({ tableName: "C_Order", docStatus: "VO", processing: false }).options).toEqual([]);
    });
});

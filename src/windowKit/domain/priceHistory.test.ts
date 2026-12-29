import {describe, expect, it} from "vitest";
import {availableRows, historyKind, historyTabs} from "./priceHistory";

const stock = (onHand: number) => ({ onHand, reserved: 0, ordered: 0, locator: "A", instance: "", warehouse: "W" });
const order = (quantity: number, purchase: boolean) => ({ quantity, purchase, date: "2026-12-22", partner: "P", instance: "", documentNo: "1", warehouse: "W" });

describe("availableRows", () => {
    it("counts down from the stock of every locator, order by order", () => {
        const rows = availableRows([stock(5), stock(3)], [order(6, false), order(10, true)]);
        expect(rows.map((row) => row.onHand)).toEqual([5, 3, 2, 12]);
        expect(rows[2]).toMatchObject({ reserved: 6, ordered: null });
        expect(rows[3]).toMatchObject({ reserved: null, ordered: 10 });
    });
});

describe("historyTabs", () => {
    it("is for products and business partners, availability for products only", () => {
        expect(historyKind(208)).toBe("product");
        expect(historyKind(259)).toBeUndefined();
        expect(historyTabs("product")).toContain("available");
        expect(historyTabs("partner")).not.toContain("available");
    });
});

import {describe, expect, it} from "vitest";
import type {InstanceStock, ShelfLife} from "../../rest/attributeSets";
import {stockChoices} from "./instanceStock";

const stock = (instanceId: number, more: Partial<InstanceStock> = {}): InstanceStock => ({ instanceId, description: "", lot: "", serNo: "",
    locator: { id: 1, name: "A1" }, warehouseId: 1, onHand: 5, reserved: 2, ordered: 0, ...more });
const life = (more: Partial<ShelfLife> = {}): ShelfLife => ({ productName: "", guaranteeDays: 100, guaranteeDaysMin: 10, minPercent: 0, minDays: 0, ...more });
const ids = (choices: ReturnType<typeof stockChoices>) => choices.map((choice) => choice.stock.instanceId);

describe("stockChoices", () => {
    it("lists a warehouse's stock, oldest first and undated last, with its quantities and shelf life", () => {
        const found = stockChoices([stock(1), stock(2, { guaranteeDate: "2027-01-01" }), stock(3, { guaranteeDate: "2026-12-30" }), stock(4, { warehouseId: 2 })],
            life(), 1, false, "2026-12-22");
        expect(ids(found)).toEqual([3, 2, 1]);
        expect(found[1].record.values).toMatchObject({ QtyAvailable: 3, ShelfLifeDays: 10, GoodForDays: 0, ShelfLifeRemainingPct: 10 });
    });

    it("leaves out empty stock and what the partner wouldn't take, unless all are shown", () => {
        const all = [stock(1, { onHand: 0, reserved: 0 }), stock(2, { guaranteeDate: "2026-12-30" }), stock(3, { guaranteeDate: "2027-02-10" })];
        expect(ids(stockChoices(all, life({ minPercent: 20 }), undefined, false, "2026-12-22"))).toEqual([3]);
        expect(stockChoices(all, life({ minPercent: 20 }), undefined, true, "2026-12-22")).toHaveLength(3);
    });
});

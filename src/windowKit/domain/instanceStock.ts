import type {InstanceStock, ShelfLife} from "../../rest/attributeSets";
import type {ModelRecord} from "../../rest/types";

const DAY = 86_400_000;

// Days from one calendar day to another ("2026-12-22").
export const daysBetween = (from: string, to: string): number =>
    Math.round((Date.parse(to.slice(0, 10) + "T00:00:00Z") - Date.parse(from.slice(0, 10) + "T00:00:00Z")) / DAY);

export interface StockChoice {
    stock: InstanceStock;
    // The row for the grid.
    record: ModelRecord;
}

// The stock to choose an instance from, as `WPAttributeInstance` lists it: a warehouse's (or every
// one's), oldest guarantee date first, then the smallest. Unless all are shown, only what holds a
// quantity and has the shelf life left that the business partner asks for.
export const stockChoices = (stock: InstanceStock[], life: ShelfLife, warehouseId: number | undefined, showAll: boolean, today: string): StockChoice[] =>
    stock.filter((entry) => warehouseId === undefined || entry.warehouseId === warehouseId)
        .map((entry) => {
            const days = entry.guaranteeDate ? daysBetween(today, entry.guaranteeDate) : undefined;
            const percent = life.guaranteeDays > 0 ? days === undefined ? undefined : Math.trunc(days / life.guaranteeDays * 100) : 0;
            return { entry, days, percent };
        })
        .filter(({ entry, days, percent }) => showAll || ((entry.onHand !== 0 || entry.reserved !== 0 || entry.ordered !== 0)
            && (life.minPercent <= 0 || (percent ?? 0) >= life.minPercent) && (life.minDays <= 0 || (days ?? 0) >= life.minDays)))
        .sort((a, b) => (a.entry.guaranteeDate ?? "9999").localeCompare(b.entry.guaranteeDate ?? "9999") || a.entry.onHand - b.entry.onHand)
        .map(({ entry, days, percent }, index) => ({ stock: entry, record: { id: index, values: {
            Description: entry.description,
            Lot: entry.lot,
            SerNo: entry.serNo,
            GuaranteeDate: entry.guaranteeDate ?? null,
            M_Locator_ID: entry.locator.name,
            QtyAvailable: entry.onHand - entry.reserved,
            QtyOnHand: entry.onHand,
            QtyReserved: entry.reserved,
            QtyOrdered: entry.ordered,
            GoodForDays: days === undefined ? null : days - life.guaranteeDaysMin,
            ShelfLifeDays: days ?? null,
            ShelfLifeRemainingPct: percent ?? null,
        } } }));

// What a locator field may choose, and a new locator's search key. Plain TypeScript.

import type {Locator, WarehouseKey} from "../../rest/locators";
import type {VariableResolver} from "./logicEvaluator";

// The record's limits on a locator field, 0 for none, as ZK's WLocatorEditor reads them: its warehouse
// (a movement's "to" locator is in its "to" warehouse) and, on a sales document, its product.
export interface LocatorLimits {
    warehouseId: number;
    productId: number;
}

const idFrom = (resolve: VariableResolver | undefined, name: string): number => Number(resolve?.(name) || 0) || 0;

export const locatorLimits = (columnName: string, resolve: VariableResolver | undefined): LocatorLimits => ({
    warehouseId: idFrom(resolve, columnName === "M_LocatorTo_ID" ? "M_WarehouseTo_ID" : "M_Warehouse_ID"),
    productId: resolve?.("IsSOTrx") === "Y" ? idFrom(resolve, "M_Product_ID") : 0,
});

// The limits as a `$filter`: a product's locators are its own, those that hold it, and any default one.
export const locatorFilter = (limits: LocatorLimits, productLocatorIds: number[]): string | undefined => {
    const terms: string[] = [];
    if(limits.warehouseId > 0) terms.push(`M_Warehouse_ID eq ${limits.warehouseId}`);
    if(limits.productId > 0) {
        terms.push(productLocatorIds.length > 0
            ? `(IsDefault eq true or M_Locator_ID in (${productLocatorIds.join(",")}))` : "IsDefault eq true");
    }
    return terms.length > 0 ? terms.join(" and ") : undefined;
}

export const locatorKey = (warehouse: WarehouseKey | undefined, { x, y, z }: Pick<Locator, "x" | "y" | "z">): string =>
    [warehouse?.value ?? "", x, y, z].join(warehouse?.separator ?? "");

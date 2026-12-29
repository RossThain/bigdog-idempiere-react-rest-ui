import {describe, expect, it} from "vitest";
import {locatorFilter, locatorKey, locatorLimits} from "./locators";

const resolver = (values: Record<string, string>) => (name: string) => values[name];

describe("locatorLimits", () => {
    it("takes the record's warehouse, and a movement's other one for its To locator", () => {
        const resolve = resolver({ M_Warehouse_ID: "103", M_WarehouseTo_ID: "104", M_Product_ID: "123" });
        expect(locatorLimits("M_Locator_ID", resolve)).toEqual({ warehouseId: 103, productId: 0 });
        expect(locatorLimits("M_LocatorTo_ID", resolve)).toEqual({ warehouseId: 104, productId: 0 });
    });

    it("limits by product only on a sales document", () => {
        expect(locatorLimits("M_Locator_ID", resolver({ IsSOTrx: "Y", M_Product_ID: "123" }))).toEqual({ warehouseId: 0, productId: 123 });
        expect(locatorLimits("M_Locator_ID", undefined)).toEqual({ warehouseId: 0, productId: 0 });
    });

    it("takes several warehouses chosen as no limit", () => {
        expect(locatorLimits("M_Locator_ID", resolver({ M_Warehouse_ID: "103,104" })).warehouseId).toBe(0);
    });
});

describe("locatorFilter", () => {
    it("joins the limits", () => {
        expect(locatorFilter({ warehouseId: 0, productId: 0 }, [])).toBeUndefined();
        expect(locatorFilter({ warehouseId: 103, productId: 123 }, [101, 102]))
            .toBe("M_Warehouse_ID eq 103 and (IsDefault eq true or M_Locator_ID in (101,102))");
        expect(locatorFilter({ warehouseId: 0, productId: 123 }, [])).toBe("IsDefault eq true");
    });
});

describe("locatorKey", () => {
    it("joins the warehouse's key and the place with its separator", () => {
        expect(locatorKey({ value: "HQ", separator: "*" }, { x: "1", y: "2", z: "3" })).toBe("HQ*1*2*3");
    });
});

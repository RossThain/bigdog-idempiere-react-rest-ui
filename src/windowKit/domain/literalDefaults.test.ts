import {expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import type {FieldDefinition} from "../../rest/types";
import {inheritedDefaults, withLiteralDefaults} from "./literalDefaults";

it("fills the plain defaults the server left out, keeping the server's values", () => {
    const fields = salesOrder().tabs[0].fields;
    const values = withLiteralDefaults(fields, { DeliveryViaRule: { id: "D", identifier: "Delivery" } });
    expect(values.FreightCostRule).toEqual({ id: "I", identifier: "" });
    expect(values.DeliveryViaRule).toEqual({ id: "D", identifier: "Delivery" });
    expect(values.IsDropShip).toBe(false);
    // @#Date@ needs the server.
    expect(values.DateOrdered).toBeUndefined();
});

it("takes an order line's warehouse from the order, when the server left the field out", () => {
    const field = { columnName: "M_Warehouse_ID", defaultValue: "@M_Warehouse_ID@", displayType: 19, displayed: true,
        displayLogic: "@OrderType@='SO'" } as FieldDefinition;
    const warehouse = { id: 103, identifier: "HQ" };
    expect(inheritedDefaults([field], {}, { M_Warehouse_ID: warehouse })).toEqual({ M_Warehouse_ID: warehouse });
    expect(inheritedDefaults([field], { M_Warehouse_ID: 104 }, { M_Warehouse_ID: warehouse })).toEqual({});
    expect(inheritedDefaults([field], {}, { M_Warehouse_ID: null })).toEqual({});
    // Not shown at all: the server sets it on save.
    expect(inheritedDefaults([{ ...field, displayed: false }], {}, { M_Warehouse_ID: warehouse })).toEqual({});
});

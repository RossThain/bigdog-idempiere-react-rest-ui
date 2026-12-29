import {describe, expect, it} from "vitest";
import {homeGroups, sideGadgets} from "./dashboardLayout";
import type {DashboardGadget} from "../../rest/types";

const gadget = (id: number, columnNo: number, line: number, showInDashboard = true): DashboardGadget => ({
    content: { id, name: "", collapsible: true }, showInDashboard, columnNo, line, collapsedByDefault: false, flexGrow: 1 });

describe("dashboard layout", () => {
    const gadgets = [gadget(1, 0, 0), gadget(2, 1, 0), gadget(3, 2, 1), gadget(4, 0, 1, false), gadget(5, 0, 2)];
    const ids = (groups: DashboardGadget[][]) => groups.map((group) => group.map((g) => g.content.id));

    it("groups rows by line and columns by column number", () => {
        expect(ids(homeGroups(gadgets, "rows"))).toEqual([[1, 2], [3], [5]]);
        expect(ids(homeGroups(gadgets, "columns"))).toEqual([[1, 5], [2], [3]]);
    });

    it("puts the gadgets not on the home page in the side panel", () => {
        expect(sideGadgets(gadgets).map((g) => g.content.id)).toEqual([4]);
    });
});

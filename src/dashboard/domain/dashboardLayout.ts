import type {DashboardGadget} from "../../rest/types";
import type {DashboardLayout} from "../../rest/dashboard";

// The home page's gadgets in groups, as ZK's `DashboardController` lays them out: in rows, one per
// line, by line then column; in columns, one per column number, by column then line.
export const homeGroups = (gadgets: DashboardGadget[], layout: DashboardLayout): DashboardGadget[][] => {
    const shown = gadgets.filter((gadget) => gadget.showInDashboard);
    const rows = layout === "rows";
    const groupOf = (gadget: DashboardGadget) => rows ? gadget.line : gadget.columnNo;
    const sorted = [...shown].sort((a, b) => rows
        ? a.line - b.line || a.columnNo - b.columnNo
        : a.columnNo - b.columnNo || a.line - b.line);
    const groups: DashboardGadget[][] = [];
    for(const gadget of sorted) {
        const last = groups[groups.length - 1];
        if(last && groupOf(last[0]) === groupOf(gadget)) last.push(gadget);
        else groups.push([gadget]);
    }
    return groups;
}

// The side panel's gadgets: those not on the home page, by column then line, in one column.
export const sideGadgets = (gadgets: DashboardGadget[]) =>
    gadgets.filter((gadget) => !gadget.showInDashboard)
        .sort((a, b) => a.columnNo - b.columnNo || a.line - b.line);

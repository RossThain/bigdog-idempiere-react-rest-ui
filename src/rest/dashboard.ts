import {queryAllModels} from "./models";
import {lookupId, optionalString} from "./raw";
import {getSysConfigValue} from "./sysConfig";
import type {DashboardContent, DashboardGadget, ModelRecord} from "./types";

// A user's dashboard, as ZK's `DashboardController` lays it out: the user's PA_DashboardPreference
// rows for the role; when there are none, the PA_DashboardContent the role may see
// (`MDashboardContentAccess.get`) with the content's own column, line and collapsed flag, which ZK
// saves as the user's preferences at that point. This reads only: it saves nothing.
// `/models` returns only active records, so two of ZK's rules can't be followed: inactive
// PA_DashboardContent_Access rows, which hide a gadget from a role, and, once the user has
// preferences, gadgets added since (ZK adds them unless an inactive preference holds them back).

export type DashboardLayout = "rows" | "columns";

export interface Dashboard {
    // DASHBOARD_LAYOUT_ORIENTATION: the home page in rows ("R") or columns. The side panel is always
    // one column.
    layout: DashboardLayout;
    gadgets: DashboardGadget[];
}

export interface DashboardSession {
    clientId: number;
    roleId: number;
    userId: number;
}

const toContent = (record: ModelRecord): DashboardContent => ({
    id: record.id,
    name: String(record.values.Name ?? ""),
    description: optionalString(record.values.Description),
    help: optionalString(record.values.Help),
    zulFilePath: optionalString(record.values.ZulFilePath),
    collapsible: record.values.IsCollapsible !== false,
});

const number = (value: unknown) => typeof value === "number" ? value : Number(value ?? 0) || 0;

// The content a role and user may see, as `MDashboardContentAccess.get`: content shown at login
// that no access row names, then one per access row for the role and user (so content named twice
// shows twice). Content and access rows are those of the client and System.
// The flag's column name is spelled IsShowinLogin in the dictionary.
export const contentForRole = (contents: ModelRecord[], access: ModelRecord[],
                               { clientId, roleId, userId }: DashboardSession): ModelRecord[] => {
    const forClient = (record: ModelRecord) => [0, clientId].includes(lookupId(record.values.AD_Client_ID) ?? 0);
    const rows = access.filter(forClient);
    const named = new Set(rows.map((row) => lookupId(row.values.PA_DashboardContent_ID)));
    const byId = new Map(contents.map((content) => [content.id, content]));
    const unnamed = contents.filter((content) => forClient(content) && content.values.IsShowinLogin === true
        && !named.has(content.id));
    const granted = rows.filter((row) => (lookupId(row.values.AD_Role_ID) ?? roleId) === roleId
            && (lookupId(row.values.AD_User_ID) ?? userId) === userId)
        .flatMap((row) => byId.get(lookupId(row.values.PA_DashboardContent_ID) ?? -1) ?? []);
    return [...unnamed, ...granted];
}

// Gadgets in ZK's order: by column then line.
const byColumnThenLine = (a: DashboardGadget, b: DashboardGadget) => a.columnNo - b.columnNo || a.line - b.line;

export const toGadgets = (contents: ModelRecord[], preferences: ModelRecord[], access: ModelRecord[],
                          session: DashboardSession): DashboardGadget[] => {
    const byId = new Map(contents.map((content) => [content.id, content]));
    const gadgets: DashboardGadget[] = preferences.length
        ? preferences.flatMap((preference) => {
            const content = byId.get(lookupId(preference.values.PA_DashboardContent_ID) ?? -1);
            return content ? [{
                content: toContent(content),
                showInDashboard: preference.values.IsShowInDashboard !== false,
                columnNo: number(preference.values.ColumnNo),
                line: number(preference.values.Line),
                collapsedByDefault: preference.values.IsCollapsedByDefault === true,
                flexGrow: number(preference.values.FlexGrow) || 1,
            }] : [];
        })
        : contentForRole(contents, access, session).map((content) => ({
            content: toContent(content),
            showInDashboard: content.values.IsShowInDashboard !== false,
            columnNo: number(content.values.ColumnNo),
            line: number(content.values.Line),
            collapsedByDefault: content.values.IsCollapsedByDefault === true,
            flexGrow: 1,
        }));
    return gadgets.sort(byColumnThenLine);
}

export const getDashboard = async (authToken: string, session: DashboardSession): Promise<Dashboard> => {
    const [ orientation, contents, preferences ] = await Promise.all([
        getSysConfigValue(authToken, "DASHBOARD_LAYOUT_ORIENTATION").catch(() => undefined),
        queryAllModels(authToken, "pa_dashboardcontent", { orderBy: ["PA_DashboardContent_ID"] }),
        queryAllModels(authToken, "pa_dashboardpreference", { orderBy: ["ColumnNo", "Line"], filter: [
            `AD_User_ID eq ${session.userId} and AD_Role_ID eq ${session.roleId} and AD_Org_ID eq 0`] }),
    ]);
    const access = preferences.length ? []
        : await queryAllModels(authToken, "pa_dashboardcontent_access", { orderBy: ["PA_DashboardContent_Access_ID"] });
    return {
        layout: orientation === "R" ? "rows" : "columns",
        gadgets: toGadgets(contents, preferences, access, session),
    };
}

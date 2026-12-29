import {type DashboardSession} from "./dashboard";
import {ACTIVE_OR_NOT, createRecord, queryAllModels, updateRecord} from "./models";
import {lookupId} from "./raw";
import type {ModelRecord} from "./types";

export interface GadgetChoices {
    items: { id: number; name: string; description?: string }[];
    chosen: number[];
}

interface GadgetRows {
    contents: ModelRecord[];
    preferences: ModelRecord[];
    access: ModelRecord[];
}

const readRows = async (authToken: string, { roleId, userId }: DashboardSession): Promise<GadgetRows> => {
    const [ contents, preferences, access ] = await Promise.all([
        queryAllModels(authToken, "pa_dashboardcontent", { orderBy: ["PA_DashboardContent_ID"] }),
        queryAllModels(authToken, "pa_dashboardpreference", { orderBy: ["PA_DashboardPreference_ID"],
            filter: [`AD_User_ID eq ${userId} and AD_Role_ID eq ${roleId} and AD_Org_ID eq 0 and ${ACTIVE_OR_NOT}`] }),
        queryAllModels(authToken, "pa_dashboardcontent_access", { orderBy: ["PA_DashboardContent_Access_ID"], filter: [ACTIVE_OR_NOT] }),
    ]);
    return { contents, preferences, access };
}

const contentOf = (record: ModelRecord) => lookupId(record.values.PA_DashboardContent_ID) ?? 0;

// The gadgets the user may have, as ZK's WGadgets lists them: those of the client and System, but those only
// kept from the role or user (an inactive access row and no active one).
export const offeredGadgets = ({ contents, access }: Pick<GadgetRows, "contents" | "access">, { clientId, roleId, userId }: DashboardSession): ModelRecord[] => {
    const forClient = (record: ModelRecord) => [0, clientId].includes(lookupId(record.values.AD_Client_ID) ?? 0);
    const mine = access.filter((row) => forClient(row) && (lookupId(row.values.AD_Role_ID) ?? roleId) === roleId
        && (lookupId(row.values.AD_User_ID) ?? userId) === userId);
    const named = (active: boolean) => new Set(mine.filter((row) => (row.values.IsActive !== false) === active).map(contentOf));
    const granted = named(true);
    const kept = named(false);
    return contents.filter((content) => forClient(content) && (granted.has(content.id) || !kept.has(content.id)));
}

export const getGadgetChoices = async (authToken: string, session: DashboardSession, shown: number[]): Promise<GadgetChoices> => {
    const rows = await readRows(authToken, session);
    const offered = offeredGadgets(rows, session);
    return {
        items: offered.map(({ id, values }) => ({ id, name: String(values.Name ?? id), description: typeof values.Description === "string" ? values.Description : undefined })),
        chosen: shown.filter((id) => offered.some((content) => content.id === id)),
    };
}

// Keeps the user's choice as ZK does: a preference for each gadget, inactive for one taken off.
export const saveGadgetChoices = async (authToken: string, session: DashboardSession, offered: number[], chosen: number[]): Promise<void> => {
    const { contents, preferences } = await readRows(authToken, session);
    for(const id of offered) {
        const wanted = chosen.includes(id);
        const own = preferences.filter((preference) => contentOf(preference) === id);
        const content = contents.find((candidate) => candidate.id === id);
        if(own.length > 0) {
            for(const preference of own) {
                if((preference.values.IsActive !== false) !== wanted) await updateRecord(authToken, "pa_dashboardpreference", preference.id, { IsActive: wanted });
            }
        } else if(wanted && content) {
            await createRecord(authToken, "pa_dashboardpreference", {
                AD_Org_ID: 0, PA_DashboardContent_ID: id, AD_Role_ID: session.roleId, AD_User_ID: session.userId,
                ColumnNo: Number(content.values.ColumnNo ?? 0), Line: Number(content.values.Line ?? 0),
                IsShowInDashboard: content.values.IsShowInDashboard !== false, IsCollapsedByDefault: content.values.IsCollapsedByDefault === true,
            });
        }
    }
}

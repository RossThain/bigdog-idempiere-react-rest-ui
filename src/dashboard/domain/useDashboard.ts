import {useEffect} from "react";
import {create} from "zustand";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import {useContextValue} from "../../env/useEnv";
import {CTX} from "../../env/context";
import {type Dashboard, type DashboardSession, getDashboard} from "../../rest/dashboard";

interface DashboardStore {
    session?: DashboardSession;
    dashboard?: Dashboard;
    error?: string;
    load: (session: DashboardSession) => void;
    // Reads it again, after the user chose other gadgets.
    reload: () => void;
}

const sameSession = (a?: DashboardSession, b?: DashboardSession) =>
    !!a && !!b && a.clientId === b.clientId && a.roleId === b.roleId && a.userId === b.userId;

// The login's dashboard, shared by the home page and the side panel, so it loads once.
const useDashboard = create<DashboardStore>()((set, get) => ({
    reload: () => {
        const { session, load } = get();
        set({ session: undefined });
        if(session) load(session);
    },
    load: (session) => {
        if(sameSession(get().session, session)) return;
        set({ session, dashboard: undefined, error: undefined });
        const current = () => sameSession(get().session, session);
        runEnvRequest((authToken) => getDashboard(authToken, session))
            .then((dashboard) => { if(current()) set({ dashboard }); })
            .catch((e: unknown) => {
                if(!current()) return;
                const shown = idempiere.restError(e);
                set({ error: shown.message || shown.title });
            });
    },
}));

const numberOrUndefined = (value: unknown) => typeof value === "number" ? value : undefined;

// Loads the dashboard of the login's client, role and user, the first time one is shown.
export const useLoadDashboard = () => {
    const clientId = numberOrUndefined(useContextValue(CTX.clientId));
    const roleId = numberOrUndefined(useContextValue(CTX.roleId));
    const userId = numberOrUndefined(useContextValue(CTX.userId));
    const load = useDashboard((state) => state.load);
    useEffect(() => {
        if(clientId !== undefined && roleId !== undefined && userId !== undefined) load({ clientId, roleId, userId });
    }, [clientId, roleId, userId, load]);
}

export default useDashboard;

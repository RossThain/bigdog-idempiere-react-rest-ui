import {create} from "zustand";
import {persist} from "zustand/middleware";
import type {NamedId} from "../rest/types";
import {contextString, CTX, type Context, type ContextValue} from "./context";

export interface AuthTokens {
    authToken: string;
    refreshToken: string;
}

// What the login screen needs to choose another role without the password: held in memory only, and the
// server ends it after a while. After a reload only the user's name is known.
export interface LoginGrant {
    userName: string;
    authToken?: string;
    clients: NamedId[];
}

interface EnvStore {
    // Null when logged out.
    auth: AuthTokens | null;
    context: Context;
    // Starts a session: the tokens, and the context set at login in place of any before it.
    logIn: (auth: AuthTokens, context: Context, grant?: LoginGrant) => void;
    grant?: LoginGrant;
    // Ends the session, back to the choice of role (`grant`), as ZK's Change Role.
    changeRole: () => void;
    // Forgets the login a role was to be chosen for.
    dropGrant: () => void;
    updateTokens: (authToken: string, refreshToken: string) => void;
    // Adds or replaces the given values, keeping the rest.
    setContext: (values: Context) => void;
    logOut: () => void;
}

const STORAGE_KEY = "idempiere-env";

// The runtime environment, kept across reloads: the session's tokens and the context.
const useEnv = create<EnvStore>()(persist(
    (set) => ({
        auth: null,
        context: {},
        logIn: (auth, context, grant) => set({ auth, context, grant }),
        changeRole: () => set(({ context, grant }) => ({ auth: null, context: {},
            grant: grant ?? { userName: contextString(context, CTX.loginName) ?? "", clients: [] } })),
        dropGrant: () => set({ grant: undefined }),
        updateTokens: (authToken, refreshToken) => set(({ auth }) => ({
            auth: auth && { authToken, refreshToken },
        })),
        setContext: (values) => set(({ context }) => ({ context: { ...context, ...values } })),
        logOut: () => set({ auth: null, context: {}, grant: undefined }),
    }),
    {
        name: STORAGE_KEY,
        partialize: ({ auth, context }) => ({ auth, context }),
    },
))

// The tokens another tab stored, when it is in the same session as this one: same client, user, role
// and organization. A refresh token works once, and the server ends the session when one is used
// again, so the tabs must all use the newest.
export const tokensFromOtherTab = (stored: string | null, mine: Pick<EnvStore, "auth" | "context">): AuthTokens | undefined => {
    if(!stored || !mine.auth) return undefined;
    const { auth, context } = (JSON.parse(stored) as { state: Pick<EnvStore, "auth" | "context"> }).state;
    const same = [CTX.clientId, CTX.userId, CTX.roleId, CTX.organizationId].every((name) => context[name] === mine.context[name]);
    return auth && same && auth.refreshToken !== mine.auth.refreshToken ? auth : undefined;
}

// Fired only for what other tabs store.
if(typeof window !== "undefined") window.addEventListener("storage", (event) => {
    if(event.key !== STORAGE_KEY) return;
    const tokens = tokensFromOtherTab(event.newValue, useEnv.getState());
    if(tokens) useEnv.setState({ auth: tokens });
});

export const useLoggedIn = () => useEnv((state) => state.auth !== null);

export const useContextValue = (name: string): ContextValue | undefined =>
    useEnv((state) => state.context[name]);

export default useEnv;

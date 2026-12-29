import {useEffect, useRef, useState} from "react";
import idempiere, {type RestError} from "idempiere-rest-client";
import {completeLogIn, getOrganizations, getRoles, getWarehouses, logIn} from "../../rest/auth";
import {queryModel} from "../../rest/models";
import type {NamedId} from "../../rest/types";
import {cachedLoader, choose, fillDown, isComplete, type LoadOptions, type LoginLevel, type LoginPath, type LoginStep, pathOf} from "./loginTree";
import {getLoginLanguages, getTranslations, type LoginLanguage} from "../../rest/messages";
import {getSysConfigValue} from "../../rest/sysConfig";
import {setMessages} from "../../registry/translate";
import useEnv from "../../env/useEnv";
import {type Context, CTX} from "../../env/context";
import {accountingContext} from "./accountingContext";

const LAST_LOGIN_KEY = "idempiere-last-login";

const readRemembered = (): Record<string, LoginPath> => {
    try {
        return JSON.parse(localStorage.getItem(LAST_LOGIN_KEY) ?? "{}");
    } catch {
        return {};
    }
}

const remember = (userName: string, path: LoginPath) => {
    const all = readRemembered();
    all[userName.toLowerCase()] = path;
    localStorage.setItem(LAST_LOGIN_KEY, JSON.stringify(all));
}

const loaderFor = (authToken: string, clients: NamedId[]): LoadOptions => cachedLoader(async (level, path) => {
    switch(level) {
        case "client": return clients;
        case "role": return getRoles(authToken, path.client!);
        case "organization": return getOrganizations(authToken, path.client!, path.role!);
        case "warehouse": return getWarehouses(authToken, path.client!, path.role!, path.organization!);
    }
});

// Each login level's id and name in the context.
const CONTEXT_NAMES: Record<LoginLevel, { id: string, name: string }> = {
    client: { id: CTX.clientId, name: CTX.clientName },
    role: { id: CTX.roleId, name: CTX.roleName },
    organization: { id: CTX.organizationId, name: CTX.organizationName },
    warehouse: { id: CTX.warehouseId, name: CTX.warehouseName },
};

// The user's name, as ZK shows it; the login name when it can't be read.
const userNameOf = async (authToken: string, userId: number, loginName: string): Promise<string> => {
    try {
        const { records } = await queryModel(authToken, "ad_user",
            { select: ["Name"], filter: [`AD_User_ID eq ${userId}`] });
        const name = records[0]?.values.Name;
        return typeof name === "string" && name ? name : loginName;
    } catch {
        return loginName;
    }
}

// The user's Automatic Commit preference (AD_UserPreference), on unless it was turned off.
const autoCommitOf = async (authToken: string, userId: number, clientId: number): Promise<"Y" | "N"> => {
    try {
        const { records } = await queryModel(authToken, "ad_userpreference",
            { select: ["AutoCommit"], filter: [`AD_User_ID eq ${userId} and AD_Client_ID eq ${clientId}`] });
        return records[0]?.values.AutoCommit === false ? "N" : "Y";
    } catch {
        return "Y";
    }
}

const LANGUAGES_KEY = "idempiere-login-languages";

interface KnownLanguages {
    languages: LoginLanguage[];
    // Of the last login here.
    last?: string;
}

// Only a session may read the login languages, so the login screen offers those the last one here found.
const readLanguages = (): KnownLanguages => {
    try {
        return JSON.parse(localStorage.getItem(LANGUAGES_KEY) ?? "null") ?? { languages: [] };
    } catch {
        return { languages: [] };
    }
}

// The UI's own words in the session's language, and the languages for the next login.
const loadLanguage = async (authToken: string, language: string): Promise<void> => {
    const [ texts, languages ] = await Promise.all([
        language.startsWith("en") ? {} : getTranslations(authToken).catch(() => ({})),
        getLoginLanguages(authToken).catch(() => readLanguages().languages),
    ]);
    setMessages(language, texts);
    localStorage.setItem(LANGUAGES_KEY, JSON.stringify({ languages, last: language }));
}

// No real choice anywhere in the tree for this user: nothing to show.
const nothingToChoose = (steps: LoginStep[]) => isComplete(steps) && steps.every((step) => step.options.length <= 1);

interface LoginState {
    userName: string;
    authToken: string;
    clients: NamedId[];
    load: LoadOptions;
    remembered: LoginPath;
}

const loginState = (userName: string, authToken: string, clients: NamedId[]): LoginState => ({
    userName, authToken, clients,
    load: loaderFor(authToken, clients),
    remembered: readRemembered()[userName.toLowerCase()] ?? {},
});

// Username and password first, then the login tree (client, role, organization, warehouse).
// A level with one option fills itself in, and the user's last choices are filled in where still
// offered. When there is no real choice at all the user is logged straight in.
const useLogin = () => {
    const logInEnv = useEnv((state) => state.logIn);
    const [ login, setLogin ] = useState<LoginState | null>(null);
    const [ steps, setSteps ] = useState<LoginStep[]>([]);
    const [ languages, setLanguages ] = useState(readLanguages);
    const [ loading, setLoading ] = useState(false);
    const [ error, setError ] = useState<RestError | null>(null);
    // Only the latest action's answer counts, if the user changes a choice while one is loading.
    const latest = useRef(0);

    const track = async <T>(work: () => Promise<T>): Promise<T | undefined> => {
        const mine = ++latest.current;
        setLoading(true);
        setError(null);
        try {
            const result = await work();
            return mine === latest.current ? result : undefined;
        } catch (e) {
            if(mine === latest.current) setError(idempiere.restError(e));
            return undefined;
        } finally {
            if(mine === latest.current) setLoading(false);
        }
    }

    const finish = async (state: LoginState, done: LoginStep[]) => {
        const path = pathOf(done);
        const tokens = await completeLogIn(state.authToken, {
            clientId: path.client!,
            roleId: path.role!,
            organizationId: path.organization,
            warehouseId: path.warehouse,
            language: languages.last,
        });
        remember(state.userName, path);
        const [ userName, accounting, autoCommit, theme ] = await Promise.all([
            userNameOf(tokens.authToken, tokens.userId, state.userName),
            accountingContext(tokens.authToken, path.client!, path.organization),
            autoCommitOf(tokens.authToken, tokens.userId, path.client!),
            getSysConfigValue(tokens.authToken, "ZK_THEME").catch(() => undefined),
            loadLanguage(tokens.authToken, tokens.language),
        ]);
        const context: Context = {
            ...accounting,
            [CTX.userId]: tokens.userId,
            [CTX.userName]: userName,
            [CTX.loginName]: state.userName,
            [CTX.autoCommit]: autoCommit,
            [CTX.language]: tokens.language,
            [CTX.menuTreeId]: tokens.menuTreeId,
            [CTX.theme]: theme ?? "",
        };
        for(const step of done) {
            if(step.selectedId === undefined) continue;
            context[CONTEXT_NAMES[step.level].id] = step.selectedId;
            context[CONTEXT_NAMES[step.level].name] = step.options.find((o) => o.id === step.selectedId)?.name ?? "";
        }
        logInEnv({ authToken: tokens.authToken, refreshToken: tokens.refreshToken }, context,
            { userName: state.userName, authToken: state.authToken, clients: state.clients });
    }

    const submitCredentials = (userName: string, password: string) => void track(async () => {
        const loggedIn = await logIn(userName, password);
        const state = loginState(userName, loggedIn.authToken, loggedIn.clients);
        const filled = await fillDown([], state.load, state.remembered);
        if(nothingToChoose(filled)) {
            await finish(state, filled);
            return;
        }
        return { state, filled };
    }).then((result) => {
        if(!result) return;
        setLogin(result.state);
        setSteps(result.filled);
    });

    const select = (level: LoginLevel, id: number) => {
        if(!login) return;
        void track(() => choose(steps, level, id, login.load, login.remembered))
            .then((next) => next && setSteps(next));
    }

    const confirm = () => {
        if(!login || !isComplete(steps)) return;
        void track(() => finish(login, steps));
    }

    // Change Role: straight to the choices, with the login the last session was made from. One the server has
    // ended leaves the username and password.
    const changing = useEnv((state) => state.grant);
    const dropGrant = useEnv((state) => state.dropGrant);
    useEffect(() => {
        if(!changing?.authToken) return;
        let left = false;
        const state = loginState(changing.userName, changing.authToken, changing.clients);
        fillDown([], state.load, state.remembered).then((filled) => {
            if(left) return;
            setLogin(state);
            setSteps(filled);
        }).catch(() => { if(!left) useEnv.setState({ grant: { userName: changing.userName, clients: [] } }); });
        return () => { left = true; };
    }, [changing]);

    // Back to the username and password.
    const reset = () => {
        dropGrant();
        latest.current++;
        setLogin(null);
        setSteps([]);
        setError(null);
        setLoading(false);
    }

    return {
        // None until a login here has found them; the server takes the client's own until one is chosen.
        languages: languages.languages,
        language: languages.last,
        selectLanguage: (last: string) => setLanguages((known) => ({ ...known, last })),
        // Whose role is being changed; the choices are on their way while `starting`.
        lastUserName: changing?.userName ?? "",
        starting: changing?.authToken !== undefined && login === null,
        choosing: login !== null,
        steps,
        complete: isComplete(steps),
        loading,
        error,
        submitCredentials,
        select,
        confirm,
        reset,
    }
}

export default useLogin;

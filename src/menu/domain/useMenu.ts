import {useEffect} from "react";
import {create} from "zustand";
import idempiere, {type RestError} from "idempiere-rest-client";
import {getMenuTree} from "../../rest/menu";
import type {MenuNode} from "../../rest/types";
import runEnvRequest from "../../env/runEnvRequest";
import {useContextValue} from "../../env/useEnv";
import {CTX} from "../../env/context";
import {folderIds, folderPath, menuLeaves, type MenuKind, pruneMenu} from "./menuTree";
import {addFavourite, createFavouriteTree, type Favourites, getFavourites, removeFavourite} from "../../rest/favourites";
import {loadRecentMenuItems, type RecentMenuItems, saveRecentMenuItems, withRecent} from "./recentMenuItems";

interface MenuLogin {
    menuTreeId: number;
    roleId: number;
    userId: number;
}

interface MenuStore {
    login?: MenuLogin;
    entries: MenuNode[];
    leaves: MenuNode[];
    loading: boolean;
    error?: RestError;
    recent: RecentMenuItems;
    // The user's favourite entries, as ZK's star and Favourites panel keep them.
    favourites: Favourites;
    // Adds the entry to the favourites, or takes it off when it is one.
    toggleFavourite: (menuId: number) => void;
    // Open folders and the selected entry in the menu tree.
    expanded: ReadonlySet<number>;
    selectedId?: number;
    // The tree's filter: kinds of entry left out, and flat view.
    hiddenKinds: ReadonlySet<MenuKind>;
    flatView: boolean;
    load: (login: MenuLogin) => void;
    refreshRecent: () => void;
    setExpanded: (id: number, expanded: boolean) => void;
    // ZK's Expand Tree: every folder open, or every one closed.
    expandAll: (expanded: boolean) => void;
    setKindShown: (kind: MenuKind, shown: boolean) => void;
    setFlatView: (flat: boolean) => void;
    // Opens the folders above an entry and selects it, as ZK does when it opens one.
    reveal: (id: number) => void;
    // An entry was opened: reveal it and save it as the most recent.
    opened: (node: MenuNode) => void;
}

const sameLogin = (a?: MenuLogin, b?: MenuLogin) =>
    !!a && !!b && a.menuTreeId === b.menuTreeId && a.roleId === b.roleId && a.userId === b.userId;

// The login role's menu, shared by the menu tree and the search box, so it loads once.
const useMenu = create<MenuStore>()((set, get) => ({
    entries: [],
    leaves: [],
    loading: false,
    recent: { ids: [] },
    favourites: { nodes: [] },
    expanded: new Set(),
    hiddenKinds: new Set(),
    flatView: false,

    load: (login) => {
        if(sameLogin(get().login, login)) return;
        set({ login, entries: [], leaves: [], loading: true, error: undefined, recent: { ids: [] },
            favourites: { nodes: [] }, expanded: new Set(), selectedId: undefined });
        const current = () => sameLogin(get().login, login);
        runEnvRequest((authToken) => getMenuTree(authToken, login.menuTreeId))
            .then((tree) => {
                if(!current()) return;
                const entries = pruneMenu(tree.entries);
                set({ entries, leaves: menuLeaves(entries), loading: false });
            })
            .catch((e) => { if(current()) set({ loading: false, error: idempiere.restError(e) }) });
        get().refreshRecent();
        runEnvRequest((authToken) => getFavourites(authToken, login.userId))
            .then((favourites) => { if(current()) set({ favourites }) })
            .catch((e) => console.warn("Favourites not loaded", e));
    },

    toggleFavourite: (menuId) => {
        const { login, favourites } = get();
        if(!login) return;
        const current = () => sameLogin(get().login, login);
        const node = favourites.nodes.find((n) => n.menuId === menuId);
        if(node) {
            set({ favourites: { ...favourites, nodes: favourites.nodes.filter((n) => n !== node) } });
            runEnvRequest((authToken) => removeFavourite(authToken, node.nodeId))
                .catch((e) => {
                    console.warn("Favourite not removed", e);
                    if(current()) set(({ favourites }) => ({ favourites: { ...favourites, nodes: [ ...favourites.nodes, node ] } }));
                });
            return;
        }
        runEnvRequest(async (authToken) => {
            const treeId = get().favourites.treeId ?? await createFavouriteTree(authToken, login.userId);
            const nodeId = await addFavourite(authToken, treeId, menuId);
            return { treeId, nodeId };
        })
            .then(({ treeId, nodeId }) => {
                if(current()) set(({ favourites }) => ({ favourites: { treeId, nodes: [ ...favourites.nodes, { nodeId, menuId } ] } }));
            })
            .catch((e) => console.warn("Favourite not added", e));
    },

    refreshRecent: () => {
        const login = get().login;
        if(!login) return;
        runEnvRequest((authToken) => loadRecentMenuItems(authToken, login.userId, login.roleId))
            .then((recent) => { if(sameLogin(get().login, login)) set({ recent }) })
            .catch((e) => console.warn("Recent menu items not loaded", e));
    },

    setExpanded: (id, open) => set(({ expanded }) => {
        const next = new Set(expanded);
        if(open) next.add(id);
        else next.delete(id);
        return { expanded: next };
    }),

    expandAll: (open) => set(({ entries }) => ({ expanded: new Set(open ? folderIds(entries) : []) })),

    setKindShown: (kind, shown) => set(({ hiddenKinds }) => {
        const next = new Set(hiddenKinds);
        if(shown) next.delete(kind);
        else next.add(kind);
        return { hiddenKinds: next };
    }),

    setFlatView: (flatView) => set({ flatView }),

    reveal: (id) => set(({ entries, expanded }) => ({
        expanded: new Set([...expanded, ...folderPath(entries, id)]),
        selectedId: id,
    })),

    opened: (node) => {
        const { login, recent, reveal } = get();
        reveal(node.id);
        if(!login) return;
        const next = { ...recent, ids: withRecent(recent.ids, node.id) };
        set({ recent: next });
        runEnvRequest((authToken) => saveRecentMenuItems(authToken, login.userId, login.roleId, next))
            .then((saved) => { if(sameLogin(get().login, login)) set(({ recent }) => ({ recent: { ...recent, preferenceId: saved.preferenceId } })) })
            .catch((e) => console.warn("Recent menu item not saved", e));
    },
}));

const numberOrUndefined = (value: unknown) => typeof value === "number" ? value : undefined;

// Loads the menu for the login in the context; call it from every component that shows the menu.
// Returns false when the login has no menu tree.
export const useLoadMenu = (): boolean => {
    const menuTreeId = numberOrUndefined(useContextValue(CTX.menuTreeId));
    const roleId = numberOrUndefined(useContextValue(CTX.roleId));
    const userId = numberOrUndefined(useContextValue(CTX.userId));
    const load = useMenu((state) => state.load);

    useEffect(() => {
        if(menuTreeId !== undefined && roleId !== undefined && userId !== undefined) {
            load({ menuTreeId, roleId, userId });
        }
    }, [menuTreeId, roleId, userId, load]);

    return menuTreeId !== undefined;
}

export default useMenu;

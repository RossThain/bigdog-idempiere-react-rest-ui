// The menu tree as plain data: folders, pruning, leaves and paths. No React.
import {MENU_ACTION, type MenuNode} from "../../rest/types";

// A folder has no action: it only holds other entries.
export const isFolder = (node: MenuNode) => node.action === undefined;

// Drops folders with nothing to open in them, at any depth.
export const pruneMenu = (entries: MenuNode[]): MenuNode[] => entries.flatMap((node) => {
    if(!isFolder(node)) return [node];
    const children = pruneMenu(node.children);
    return children.length ? [{ ...node, children }] : [];
});

// Every entry that opens something, at any depth, in tree order.
export const menuLeaves = (entries: MenuNode[]): MenuNode[] =>
    entries.flatMap((node) => isFolder(node) ? menuLeaves(node.children) : [node]);

// The ids of the folders above an entry, top first; empty when it isn't in the tree.
export const folderPath = (entries: MenuNode[], id: number): number[] => {
    for(const node of entries) {
        if(node.id === id) return [];
        if(isFolder(node)) {
            const below = folderPath(node.children, id);
            if(below.length || node.children.some((child) => child.id === id)) return [node.id, ...below];
        }
    }
    return [];
}

// What an entry opens, as ZK sorts its menu entries for their icons and the menu filter.
export type MenuKind = "report" | "process" | "workflow" | "form" | "info" | "window";

export const MENU_KINDS: readonly MenuKind[] = ["report", "process", "workflow", "window", "form", "info"];

export const menuKind = (action?: string): MenuKind => {
    switch(action) {
        case MENU_ACTION.report: return "report";
        case MENU_ACTION.process:
        case MENU_ACTION.task: return "process";
        case MENU_ACTION.workflow: return "workflow";
        case MENU_ACTION.form: return "form";
        case MENU_ACTION.info: return "info";
        default: return "window";
    }
}

// ZK's flat view inserts each entry before the first entry of the same kind whose name sorts
// after it, else at the end (`MenuTreeFilterPanel.findFlatViewSibling`).
const insertFlat = (list: MenuNode[], node: MenuNode) => {
    const kind = menuKind(node.action);
    const at = list.findIndex((other) => menuKind(other.action) === kind && node.name < other.name);
    if(at < 0) list.push(node);
    else list.splice(at, 0, node);
}

// The menu as the popup's filter shows it: entries of a hidden kind left out (their folders stay,
// as in ZK), and in flat view every top folder holding all the entries below it, without the
// folders in between.
export const filterMenu = (entries: MenuNode[], hiddenKinds: ReadonlySet<MenuKind>, flat: boolean): MenuNode[] => {
    const shown = (node: MenuNode) => !hiddenKinds.has(menuKind(node.action));
    const filter = (nodes: MenuNode[]): MenuNode[] => nodes.flatMap((node) => {
        if(!isFolder(node)) return shown(node) ? [node] : [];
        return [{ ...node, children: filter(node.children) }];
    });
    const filtered = filter(entries);
    if(!flat) return filtered;
    return filtered.map((node) => {
        if(!isFolder(node)) return node;
        const children: MenuNode[] = [];
        menuLeaves(node.children).forEach((leaf) => insertFlat(children, leaf));
        return { ...node, children };
    });
}

// Every folder's id, at any depth.
export const folderIds = (entries: MenuNode[]): number[] =>
    entries.flatMap((node) => isFolder(node) ? [node.id, ...folderIds(node.children)] : []);

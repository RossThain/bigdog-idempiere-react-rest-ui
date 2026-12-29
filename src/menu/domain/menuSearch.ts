// Searching the menu as ZK's global search does (`MenuSearchController`). No React.
import type {MenuNode} from "../../rest/types";

// ZK shows this many matches, then a "..." row that loads the rest.
export const FIRST_RESULTS = 50;

// Lower case without accents, as ZK's `Util.deleteAccents(...toLowerCase())`.
export const foldText = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Every entry by name, then the recently opened ones moved to the top in their own order.
export const orderEntries = (leaves: MenuNode[], recentIds: number[]): MenuNode[] => {
    const byName = [...leaves].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    const recent = recentIds.flatMap((id) => byName.filter((node) => node.id === id).slice(0, 1));
    return [...recent, ...byName.filter((node) => !recent.includes(node))];
}

// Under 3 characters a name must start with the text, from 3 it need only contain it.
export const matchesSearch = (name: string, text: string) => {
    const folded = foldText(text);
    return folded.length < 3 ? foldText(name).startsWith(folded) : foldText(name).includes(folded);
}

export const searchEntries = (ordered: MenuNode[], text: string): MenuNode[] => {
    const trimmed = text.trim();
    return trimmed ? ordered.filter((node) => matchesSearch(node.name, trimmed)) : ordered;
}

// What Enter opens: the entry named exactly the text, ignoring case, else the first whose name
// starts with it once there are 3 characters. Only among the rows shown.
export const entryForEnter = (shown: MenuNode[], text: string): MenuNode | undefined => {
    const lower = text.toLowerCase();
    if(!lower) return undefined;
    return shown.find((node) => node.name.toLowerCase() === lower)
        ?? (lower.length >= 3 ? shown.find((node) => node.name.toLowerCase().startsWith(lower)) : undefined);
}

// The record Enter opens on the Search tab, as ZK's `DocumentSearchController.onOk`: the one labelled
// exactly as typed, else the first whose label starts with it (3+ characters).
export const hitForEnter = <T extends { label: string }>(hits: T[], text: string): T | undefined => {
    const lower = text.toLowerCase();
    if(!lower) return undefined;
    return hits.find((hit) => hit.label.toLowerCase() === lower)
        ?? (lower.length >= 3 ? hits.find((hit) => hit.label.toLowerCase().startsWith(lower)) : undefined);
}

// The text a record search matches, highlighted in its results: after "/CODE " when given.
export const recordSearchText = (typed: string): string => {
    const match = /^\/\S+\s+(.*)$/.exec(typed);
    return (match ? match[1] : typed).trim();
}

export interface TextPart {
    text: string;
    match: boolean;
}

// The name cut into parts, every place it contains the text marked, ignoring case and accents.
export const highlightParts = (name: string, text: string): TextPart[] => {
    const needle = foldText(text.trim());
    const folded = foldText(name);
    // Folding can change a name's length (a letter and its accent become one); then don't highlight.
    if(!needle || folded.length !== name.length) return [{ text: name, match: false }];
    const parts: TextPart[] = [];
    let at = 0;
    for(let found = folded.indexOf(needle); found >= 0; found = folded.indexOf(needle, at)) {
        if(found > at) parts.push({ text: name.slice(at, found), match: false });
        parts.push({ text: name.slice(found, found + needle.length), match: true });
        at = found + needle.length;
    }
    if(at < name.length) parts.push({ text: name.slice(at), match: false });
    return parts;
}

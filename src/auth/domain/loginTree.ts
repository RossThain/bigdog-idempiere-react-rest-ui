// The choices after the username and password form a tree: each client has its own roles, each
// client + role its own organizations, and each client + role + organization its own warehouses.
// This walks one path down it. Plain TypeScript, no React.
import type {NamedId} from "../../rest/types";

export const LEVELS = ["client", "role", "organization", "warehouse"] as const;

export type LoginLevel = typeof LEVELS[number];

// The ids chosen so far, from the top of the tree down.
export type LoginPath = Partial<Record<LoginLevel, number>>;

export interface LoginStep {
    level: LoginLevel;
    options: NamedId[];
    selectedId?: number;
}

// Loads the options of one level under the path above it.
export type LoadOptions = (level: LoginLevel, path: LoginPath) => Promise<NamedId[]>;

export const pathOf = (steps: LoginStep[]): LoginPath =>
    Object.fromEntries(steps.filter((step) => step.selectedId !== undefined)
        .map((step) => [step.level, step.selectedId])) as LoginPath;

// Done when every level has a choice, or the chosen organization has no warehouses.
export const isComplete = (steps: LoginStep[]): boolean => {
    const warehouses = steps.find((step) => step.level === "warehouse");
    return !!warehouses && (warehouses.selectedId !== undefined || warehouses.options.length === 0);
}

// A level picks itself when it has one option, or when the user's last choice is still offered.
const preselect = (options: NamedId[], remembered?: number): number | undefined => {
    if(options.length === 1) return options[0].id;
    return options.some((option) => option.id === remembered) ? remembered : undefined;
}

// Fills in the levels below the last step, loading each one, until a level needs the user to choose.
export const fillDown = async (steps: LoginStep[], load: LoadOptions, remembered: LoginPath = {}): Promise<LoginStep[]> => {
    const filled = [...steps];
    for(let i = filled.length; i < LEVELS.length; i++) {
        const above = filled[i - 1];
        if(above && above.selectedId === undefined) break;
        const level = LEVELS[i];
        const options = await load(level, pathOf(filled));
        filled.push({ level, options, selectedId: preselect(options, remembered[level]) });
    }
    return filled;
}

// Chooses an option at one level: everything below it is dropped and filled in again.
export const choose = (steps: LoginStep[], level: LoginLevel, id: number, load: LoadOptions, remembered: LoginPath = {}): Promise<LoginStep[]> => {
    const index = steps.findIndex((step) => step.level === level);
    if(index < 0) throw new Error(`No ${level} to choose yet`);
    const kept = steps.slice(0, index + 1);
    kept[index] = { ...kept[index], selectedId: id };
    return fillDown(kept, load, remembered);
}

// Remembers each branch already loaded, so going back to an earlier choice costs no calls.
export const cachedLoader = (load: LoadOptions): LoadOptions => {
    const cache = new Map<string, Promise<NamedId[]>>();
    return (level, path) => {
        const key = level + ":" + LEVELS.map((l) => path[l] ?? "").join("/");
        let found = cache.get(key);
        if(!found) {
            found = load(level, path);
            found.catch(() => cache.delete(key));
            cache.set(key, found);
        }
        return found;
    }
}

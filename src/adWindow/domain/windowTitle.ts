import {contextText, type RecordValues} from "../../windowKit/domain/fieldValue";
import type {VariableResolver} from "../../windowKit/domain/logicEvaluator";
import type {ReferencedColumn} from "../../rest/models";

// The columns ZK names a record by in its tab's title, when the window has no title logic.
const TITLE_COLUMNS = ["DocumentNo", "Value", "Name"];

export interface TitleSource {
    windowName: string;
    // The header record's values.
    values: RecordValues;
    // A record is new or has changes not saved: the title starts with "*".
    unsaved?: boolean;
    // AD_Window.TitleLogic, read with `resolve`.
    titleLogic?: string;
    resolve?: VariableResolver;
}

// A window's tab title, as ZK's (AbstractADWindowContent's status update): "*" while unsaved, the
// window's name, then its title logic read; or, with none, the header record's document number,
// search key and name, those it has (AEnv.getDialogHeader). A new order
// shows the number it will get, as "<1000>", from the value its callout sets.
export const windowTitle = ({ windowName, values, unsaved, titleLogic, resolve }: TitleSource): string => {
    const prefix = unsaved ? "*" : "";
    if(titleLogic && resolve) return withoutColon(`${prefix}${windowName}: ${parseTitleLogic(titleLogic, resolve)}`.trim());
    const parts = TITLE_COLUMNS.map((column) => contextText(values[column])).filter((part) => part !== "");
    return withoutColon(`${prefix}${windowName}: ${parts.join("  ")}`.trim());
}

const withoutColon = (header: string) => header.endsWith(":") ? header.slice(0, -1) : header;

// Each @variable@ replaced by its value, "" when it has none, and "@@" by "@", as ZK's Env.parseContext.
export const parseTitleLogic = (logic: string, resolve: VariableResolver): string =>
    logic.replace(/@([^@]*)@/g, (_, name: string) => name === "" ? "@" : resolve(name) ?? "");

// The `@Column<SubColumn>@` variables in title logic: a column of the record a key points to, which
// ZK reads from the saved record (Env.parseVariable with its PO), so they are fetched.
export const titleReferences = (logic: string): ReferencedColumn[] =>
    [...logic.matchAll(/@([^@<>]+)<([^@<>]+)>@/g)].map(([, column, subColumn]) => ({ column, subColumn }));

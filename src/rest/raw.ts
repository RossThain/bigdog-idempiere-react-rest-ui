import type {Lookup, RecordValue} from "./types";

// Sent to empty a field that holds a record's id: the server refuses null for one.
export const NO_RECORD = -1;

export type RawObject = Record<string, unknown>;

const isObject = (value: unknown): value is RawObject =>
    value !== null && typeof value === "object" && !Array.isArray(value);

export const toLookup = (value: unknown): Lookup | undefined => {
    if(!isObject(value) || !("identifier" in value)) return undefined;
    return { id: value.id as number | string, identifier: String(value.identifier ?? "") };
}

export const toRecordValue = (value: unknown): RecordValue => {
    if(value === null || value === undefined) return null;
    if(typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
    return toLookup(value) ?? toSelections(value) ?? toImage(value) ?? toUnnamed(value) ?? null;
}

// A field that can hold several choices comes as `{ selections: [{ id, identifier }] }`: one value of
// their ids and names, comma-separated, as iDempiere stores the ids and ZK shows the names.
const toSelections = (value: unknown): Lookup | undefined => {
    if(!isObject(value) || !Array.isArray(value.selections)) return undefined;
    const chosen = value.selections.map(toLookup).filter((choice) => choice !== undefined);
    if(chosen.length === 0) return undefined;
    return severalChoices(chosen);
}

export const severalChoices = (chosen: Lookup[]): Lookup => ({
    id: chosen.map((choice) => choice.id).join(","),
    identifier: chosen.map((choice) => choice.identifier).join(", "),
    selections: chosen,
});

// An image comes as `{ id, data }`, with no name. One stored as an address only has no data.
const toImage = (value: unknown): Lookup | undefined =>
    isObject(value) && value["model-name"] === "ad_image" && typeof value.id === "number"
        ? { id: value.id, identifier: "", data: optionalString(value.data) } : undefined;

// Several values of a list come as one id ("GET,PUT") that the server has no name for.
const toUnnamed = (value: unknown): Lookup | undefined =>
    isObject(value) && typeof value.id === "string" ? { id: value.id, identifier: value.id } : undefined;

export const lookupId = (value: unknown): number | undefined => {
    const id = toLookup(value)?.id;
    return typeof id === "number" ? id : undefined;
}

export const optionalString = (value: unknown): string | undefined =>
    typeof value === "string" && value !== "" ? value : undefined;

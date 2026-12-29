// ZK's ValuePreference: what it stores for a field's value, and how it says who it is for. Plain TypeScript.

import type {FieldDefinition, RecordValue} from "../../rest/types";
import {contextText, valueKind} from "./fieldValue";

export interface PreferenceLevels {
    organization: boolean;
    user: boolean;
    window: boolean;
    // Only asked for a process's parameters.
    process: boolean;
}

// What a role of this Preference Level (AD_Role.PreferenceType) starts with, and may change: for every
// organization only at Client, for every user at Client or Organization.
export const startLevels = (preferenceType: string): PreferenceLevels => ({ organization: preferenceType !== "C", user: true, window: true, process: true });
export const mayChange = (preferenceType: string): PreferenceLevels =>
    ({ organization: preferenceType === "C", user: preferenceType === "C" || preferenceType === "O", window: true, process: true });

export const preferenceExplanation = ({ organization, user, window, process }: PreferenceLevels, isParameter = false): string =>
    `For ${organization ? "this Client and Organization" : "all Organizations of this Client"}, ${user ? "this User" : "all Users"} ${
        window ? "and this Window" : "and all Windows"}${isParameter ? process ? " and this Process" : " and all Processes" : ""}`;

const twoDigits = (part: number) => String(part).padStart(2, "0");

// The value as iDempiere stores it and reads it back as a default; undefined for an empty one it has no
// way to say.
export const preferenceValue = (field: Pick<FieldDefinition, "displayType">, value: RecordValue): string | undefined => {
    const kind = valueKind(field.displayType);
    const isEmpty = value === null || value === "";
    switch(kind) {
        case "lookup": return isEmpty ? "-1" : contextText(value);
        case "date":
        case "time": return isEmpty ? " " : contextText(value);
        case "dateTime": {
            if(isEmpty) return " ";
            const date = new Date(contextText(value));
            return Number.isNaN(date.getTime()) ? contextText(value)
                : `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())} ${
                    [date.getHours(), date.getMinutes(), date.getSeconds()].map(twoDigits).join(":")}`;
        }
        default: return isEmpty ? undefined : contextText(value);
    }
}

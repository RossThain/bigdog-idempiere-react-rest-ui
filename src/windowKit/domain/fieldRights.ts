// What a role may do from a field's right-click menu, read as the menu opens and kept while the app runs.

import runEnvRequest from "../../env/runEnvRequest";
import {isNewRestricted} from "../../rest/quickEntry";
import {getPreferenceType} from "../../rest/recordInfo";
import type {FieldDefinition} from "../../rest/types";
import {fieldMenuEntries} from "./fieldMenu";
import {lookupSource} from "./lookups";
import {cached} from "./cached";
import {quickEntryWindow} from "./quickEntryWindow";

export interface FieldRights {
    // The role's Preference Level: "C", "O", "U" or "N".
    preferenceType: string;
    // The window whose quick entry adds and changes the field's records; none when there is none to use.
    quickEntryWindowId?: number;
    // The window's New button isn't kept from the role.
    canAdd: boolean;
    // The field's records are business partners' addresses.
    isPartnerLocation: boolean;
}

const preferenceTypes = cached<string>();

const restrictions = cached<boolean>();

const fieldQuickEntry = async (field: FieldDefinition, roleId: number, isSOTrx: boolean): Promise<number | undefined> => {
    const source = await lookupSource(field);
    return source && quickEntryWindow(source.tableId, roleId, isSOTrx, source.zoomWindowId);
}

// What can't be read counts as not allowed.
export const loadFieldRights = async (field: FieldDefinition, roleId: number, isSOTrx: boolean): Promise<FieldRights> => {
    const isLookup = fieldMenuEntries(field).includes("new");
    const [ preferenceType, quickEntryWindowId, source ] = await Promise.all([
        preferenceTypes(String(roleId), () => runEnvRequest((authToken) => getPreferenceType(authToken, roleId))).catch(() => "N"),
        isLookup ? fieldQuickEntry(field, roleId, isSOTrx).catch(() => undefined) : undefined,
        isLookup ? lookupSource(field).catch(() => undefined) : undefined,
    ]);
    const canAdd = quickEntryWindowId !== undefined && !await restrictions(`${roleId}:${quickEntryWindowId}`,
        () => runEnvRequest((authToken) => isNewRestricted(authToken, quickEntryWindowId, roleId))).catch(() => false);
    return { preferenceType, quickEntryWindowId, canAdd, isPartnerLocation: source?.tableName === "C_BPartner_Location" };
}

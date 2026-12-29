// The entries of a field's right-click menu, as ZK's WEditorPopupMenu and its editors give them. Plain
// TypeScript. Drill Assistant and Field Suggestions aren't here: see docs/backend-limitations.md.

import {DISPLAY_TYPE, type FieldDefinition} from "../../rest/types";
import {valueKind} from "./fieldValue";

export type FieldMenuEntry = "zoom" | "refresh" | "preference" | "new" | "update" | "location" | "editor" | "changeLog";

// ZK's order.
export const FIELD_MENU_ORDER: FieldMenuEntry[] = ["zoom", "refresh", "preference", "new", "update", "location", "editor", "changeLog"];

// What a field of this type can have, before the role's rights and the field's own table are asked about.
export const fieldMenuEntries = (field: FieldDefinition): FieldMenuEntry[] => {
    // A password's editor has no menu.
    if(field.encrypted) return [];
    const entries = typeEntries(field.displayType);
    return field.virtual ? entries.filter((entry) => entry !== "preference" && entry !== "changeLog") : entries;
}

const typeEntries = (displayType: number): FieldMenuEntry[] => {
    switch(displayType) {
        case DISPLAY_TYPE.table:
        case DISPLAY_TYPE.tableDir:
        case DISPLAY_TYPE.search: return FIELD_MENU_ORDER.filter((entry) => entry !== "editor");
        case DISPLAY_TYPE.locator: return ["zoom", "refresh", "preference", "changeLog"];
        case DISPLAY_TYPE.list:
        case DISPLAY_TYPE.radioGroupList:
        case DISPLAY_TYPE.chosenMultipleSelectionList:
        case DISPLAY_TYPE.chosenMultipleSelectionTable:
        case DISPLAY_TYPE.chosenMultipleSelectionSearch:
        case DISPLAY_TYPE.payment: return ["refresh", "preference", "changeLog"];
        case DISPLAY_TYPE.account: return ["preference", "changeLog"];
        case DISPLAY_TYPE.location: return ["zoom", "preference", "changeLog"];
        case DISPLAY_TYPE.productAttribute:
        case DISPLAY_TYPE.assignment: return ["zoom", "changeLog"];
        case DISPLAY_TYPE.color:
        case DISPLAY_TYPE.id: return [];
        case DISPLAY_TYPE.url: return ["preference", "changeLog"];
    }
    switch(valueKind(displayType)) {
        case "yesNo":
        case "number":
        case "date":
        case "dateTime":
        case "time": return ["preference", "changeLog"];
        case "text": return ["preference", "editor", "changeLog"];
        default: return [];
    }
}

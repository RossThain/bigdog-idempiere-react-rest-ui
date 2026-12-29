// A field that holds several choices ("chosen multiple selection"): which editor chooses one, and its
// value as a list. Plain TypeScript.

import {severalChoices} from "../../rest/raw";
import {DISPLAY_TYPE, type FieldDefinition, type Lookup, type RecordValue} from "../../rest/types";

export const isMultiple = (field: Pick<FieldDefinition, "displayType">): boolean =>
    field.displayType === DISPLAY_TYPE.chosenMultipleSelectionList || field.displayType === DISPLAY_TYPE.chosenMultipleSelectionTable
    || field.displayType === DISPLAY_TYPE.chosenMultipleSelectionSearch;

// The same field choosing one: a list, a table's dropdown or a search.
export const singleField = <T extends FieldDefinition>(field: T): T => {
    switch(field.displayType) {
        case DISPLAY_TYPE.chosenMultipleSelectionList: return { ...field, displayType: DISPLAY_TYPE.list };
        case DISPLAY_TYPE.chosenMultipleSelectionSearch: return { ...field, displayType: DISPLAY_TYPE.search };
        default: return { ...field, displayType: field.referenceValueId === undefined ? DISPLAY_TYPE.tableDir : DISPLAY_TYPE.table };
    }
}

// Its choices. One with only ids, a list's or a default's, is named by `nameOf`, else by its id.
export const chosenOf = (value: RecordValue, nameOf: (id: string) => string | undefined = () => undefined): Lookup[] => {
    if(value === null || value === "") return [];
    if(typeof value === "object" && value.selections) return value.selections;
    return String(typeof value === "object" ? value.id : value).split(",").filter((id) => id !== "")
        .map((id) => ({ id, identifier: nameOf(id) ?? id }));
}

// Empty is no value. A choice already there isn't added again.
export const withChoices = (chosen: Lookup[], added: RecordValue[]): Lookup | null => {
    const all = [...chosen];
    for(const choice of added) {
        if(typeof choice === "object" && choice !== null && !all.some((other) => String(other.id) === String(choice.id))) all.push(choice);
    }
    return all.length > 0 ? severalChoices(all) : null;
}

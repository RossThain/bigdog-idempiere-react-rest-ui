import type {Attribute, AttributeSet, AttributeSetInstance, StoredAttribute} from "../../rest/attributeSets";
import type {ModelValues} from "../../rest/models";
import {DISPLAY_TYPE, type FieldDefinition, type RecordValue} from "../../rest/types";
import {formatDate, valueKind} from "./fieldValue";
import plainField from "./plainField";

// Attribute values as their editors hold them, by attribute id: a list's as a lookup of its value,
// several as their ids with commas between, the others as a column of their type holds them.
export type AttributeValues = Record<number, RecordValue>;

// The field an attribute is edited as (`WPAttributeDialog.addAttributeLine`).
export const attributeField = (attribute: Attribute): FieldDefinition => ({
    ...plainField(attribute.id, attribute.name, attribute.name, attribute.type === "R" ? attribute.referenceId ?? DISPLAY_TYPE.string
        : attribute.type === "N" ? DISPLAY_TYPE.number
        : attribute.type === "D" ? DISPLAY_TYPE.date
        : attribute.type === "L" ? DISPLAY_TYPE.tableDir : DISPLAY_TYPE.string),
    description: attribute.description,
    mandatory: attribute.mandatory,
    referenceValueId: attribute.type === "R" ? attribute.referenceValueId : undefined,
    validationRuleId: attribute.type === "R" ? attribute.validationRuleId : undefined,
});

// The text of a date, a time or both, as MAttributeInstance.setValueDate writes it.
const dateText = (value: string, displayType: number): string => {
    if(displayType === DISPLAY_TYPE.date) return value.slice(0, 10);
    const date = new Date(value);
    if(Number.isNaN(date.getTime())) return value;
    const two = (part: number) => String(part).padStart(2, "0");
    const time = `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
    return displayType === DISPLAY_TYPE.time ? time
        : `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${time}`;
}

// A stored value as its editor holds it (`WPAttributeDialog.setEditorAttribute`).
export const attributeValue = (attribute: Attribute, stored: StoredAttribute | undefined): RecordValue => {
    if(!stored) return null;
    if(attribute.type === "L") {
        return stored.choiceId ? { id: stored.choiceId,
            identifier: attribute.choices.find((choice) => choice.id === stored.choiceId)?.name ?? stored.value ?? "" } : null;
    }
    if(attribute.type === "C") return stored.choiceIds ?? null;
    const { displayType } = attributeField(attribute);
    switch(valueKind(displayType)) {
        case "number": return stored.number ?? null;
        case "date": return stored.date ?? null;
        // The column holds only the day: the time is in the text.
        case "dateTime": return stored.value && /^\d{4}-\d\d-\d\d \d\d:/.test(stored.value) ? stored.value.replace(" ", "T") : stored.date ?? null;
        case "yesNo": return stored.value === undefined ? null : stored.value === "Y";
        case "lookup":
            if(displayType === DISPLAY_TYPE.list) return stored.value ? { id: stored.value, identifier: stored.value } : null;
            return stored.number ? { id: stored.number, identifier: stored.value ?? String(stored.number) } : null;
        default: return stored.value ?? null;
    }
}

// An editor's value as it is stored, with the text MAttributeInstance keeps beside it.
export const storedAttribute = (attribute: Attribute, value: RecordValue): StoredAttribute => {
    const attributeId = attribute.id;
    if(attribute.type === "C") {
        const ids = value ? String(value).split(",").map(Number) : [];
        return { attributeId, choiceIds: ids.length ? ids.join(",") : undefined,
            value: ids.length ? ids.map((id) => attribute.choices.find((choice) => choice.id === id)?.name ?? String(id)).join(", ") : undefined };
    }
    const { displayType } = attributeField(attribute);
    if(valueKind(displayType) === "yesNo") return { attributeId, value: value === true ? "Y" : "N" };
    if(value === null || value === "") return { attributeId };
    if(typeof value === "object") {
        if(attribute.type === "L") return { attributeId, choiceId: Number(value.id), value: value.identifier };
        if(displayType === DISPLAY_TYPE.list) return { attributeId, value: String(value.id) };
        return { attributeId, number: Number(value.id), value: value.identifier };
    }
    if(typeof value === "number") return { attributeId, number: value, value: String(value) };
    const kind = valueKind(displayType);
    if(kind === "date" || kind === "dateTime" || kind === "time") {
        const shown = dateText(String(value), displayType);
        return { attributeId, date: kind === "time" ? undefined : shown.slice(0, 10), value: shown };
    }
    return { attributeId, value: String(value) };
}

// A stored value's columns, the empty ones too, so a save clears them. A lookup is cleared with 0, as
// ZK's: the server refuses null for one.
export const attributeColumns = (stored: StoredAttribute): ModelValues => ({
    ...stored.uid ? { uid: stored.uid } : {},
    M_Attribute_ID: stored.attributeId,
    Value: stored.value ?? null,
    ValueNumber: stored.number ?? null,
    ValueDate: stored.date ?? null,
    M_AttributeValue_ID: stored.choiceId ?? 0,
    ValueMultipleSelection: stored.choiceIds ?? null,
});

// The names of the mandatory parts left empty, as ZK's FillMandatory lists them. `productWindow`: the
// product's own attributes, which have no lot, serial number or guarantee date.
export const missingAttributes = (set: AttributeSet, attributes: Attribute[], instance: AttributeSetInstance, values: AttributeValues,
                                  productWindow: boolean): string[] => [
    ...!productWindow && set.lot && set.lotMandatory && instance.lot === "" ? ["Lot No"] : [],
    ...!productWindow && set.serNo && set.serNoMandatory && instance.serNo === "" ? ["Serial No"] : [],
    ...!productWindow && set.guaranteeDate && set.guaranteeDateMandatory && !instance.guaranteeDate ? ["Guarantee Date"] : [],
    ...attributes.filter((attribute) => attribute.mandatory && storedAttribute(attribute, values[attribute.id] ?? null).value === undefined)
        .map((attribute) => attribute.name),
];

// An instance's description, as `MAttributeSetInstance.setDescription` builds it: its attributes'
// values, serial number, lot and guarantee date, then the product's attributes.
export const describeInstance = (set: AttributeSet, instance: Omit<AttributeSetInstance, "description">, locale?: string): string => {
    const valueOf = (attribute: Attribute) => instance.values.find((value) => value.attributeId === attribute.id);
    let description = "";
    const add = (part: string) => { description += (description === "" ? "" : "_") + part; };
    for(const attribute of set.attributes.filter((candidate) => candidate.instance)) {
        const value = valueOf(attribute)?.value;
        if(value !== undefined) add(value);
    }
    if(set.serNo && instance.serNo !== "") add(set.serNoStart + instance.serNo + set.serNoEnd);
    if(set.lot && instance.lot !== "") add(set.lotStart + instance.lot + set.lotEnd);
    if(set.guaranteeDate && instance.guaranteeDate) add(formatDate(instance.guaranteeDate, locale));
    for(const attribute of set.attributes.filter((candidate) => !candidate.instance)) {
        const stored = valueOf(attribute);
        if(stored) add(stored.value ?? "");
    }
    return description;
}

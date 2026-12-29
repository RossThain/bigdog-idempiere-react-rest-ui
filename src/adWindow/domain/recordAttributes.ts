import runEnvRequest from "../../env/runEnvRequest";
import type {Attribute} from "../../rest/attributeSets";
import {searchLookup} from "../../rest/lookups";
import type {ModelValues} from "../../rest/models";
import {getRecordAttributes, getTableAttributes, saveRecordAttribute, type RecordAttribute} from "../../rest/recordAttributes";
import type {RecordValue} from "../../rest/types";
import {attributeField, attributeValue, storedAttribute, type AttributeValues} from "../../windowKit/domain/attributes";
import {isEmptyValue} from "../../windowKit/domain/fieldValue";
import {lookupSource} from "../../windowKit/domain/lookups";

export interface RecordAttributes {
    attributes: Attribute[];
    stored: RecordAttribute[];
    values: AttributeValues;
}

// The one column each kind of value is kept in, as ZK's WTableAttribute saves it: unlike an attribute
// set instance's, a number, date or record has no text beside it. Undefined for no value, which has
// no row.
export const recordAttributeColumns = (attribute: Attribute, value: RecordValue): ModelValues | undefined => {
    if(value === null || isEmptyValue(attributeField(attribute), value)) return undefined;
    const stored = storedAttribute(attribute, value);
    if(stored.choiceId !== undefined) return { M_AttributeValue_ID: stored.choiceId };
    if(stored.number !== undefined) return { ValueNumber: stored.number };
    if(stored.date !== undefined) return { ValueDate: stored.date };
    return { Value: stored.value ?? null };
}

// A referenced record is stored by its id alone, so its name is read.
const named = async (attribute: Attribute, value: RecordValue): Promise<RecordValue> => {
    if(attribute.type !== "R" || typeof value !== "object" || value === null || typeof value.id !== "number") return value;
    const { id } = value;
    try {
        const source = await lookupSource(attributeField(attribute));
        const [ found ] = source ? await runEnvRequest((authToken) => searchLookup(authToken, source, { id, top: 1 })) : [];
        return found ? { id: found.id, identifier: found.name } : value;
    } catch {
        return value;
    }
}

export const loadRecordAttributes = async (tableId: number, recordId: number): Promise<RecordAttributes> => {
    const [ all, stored ] = await runEnvRequest((authToken) => Promise.all([
        getTableAttributes(authToken, tableId), getRecordAttributes(authToken, tableId, recordId)]));
    // A record's row has no column for several values, and ZK keeps none.
    const attributes = all.filter((attribute) => attribute.type !== "C");
    const values = await Promise.all(attributes.map(async (attribute) => [attribute.id, await named(attribute,
        attributeValue(attribute, stored.find((row) => row.attributeId === attribute.id)))] as const));
    return { attributes, stored, values: Object.fromEntries(values) };
}

// Saves what changed, each value on its own as ZK does.
export const saveRecordAttributes = async (tableId: number, recordId: number, { attributes, stored, values: before }: RecordAttributes,
                                           values: AttributeValues): Promise<void> => {
    for(const attribute of attributes) {
        const value = values[attribute.id] ?? null;
        if(JSON.stringify(value) === JSON.stringify(before[attribute.id] ?? null)) continue;
        await runEnvRequest((authToken) => saveRecordAttribute(authToken, tableId, recordId, attribute.id,
            stored.find((row) => row.attributeId === attribute.id)?.id, recordAttributeColumns(attribute, value)));
    }
}

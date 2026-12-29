import {getAttributes, toStoredAttribute, type Attribute, type StoredAttribute} from "./attributeSets";
import {createRecord, deleteRecord, queryAllModels, updateRecord, type ModelValues} from "./models";
import {lookupId} from "./raw";

const attributeSetIds = async (authToken: string, tableId: number): Promise<number[]> =>
    (await queryAllModels(authToken, "ad_tableattributeset", { select: ["M_AttributeSet_ID"],
        filter: [`AD_Table_ID eq ${tableId}`], orderBy: ["AD_TableAttributeSet_ID"] }))
        .flatMap((set) => lookupId(set.values.M_AttributeSet_ID) ?? []);

// Whether the table's records have attributes (`MTableAttributeSet.hasTableAttributeSet`).
export const hasRecordAttributes = async (authToken: string, tableId: number): Promise<boolean> =>
    (await attributeSetIds(authToken, tableId)).length > 0;

// The attributes of every set the table has, each once (`MTableAttributeSet.getMAttributes`).
export const getTableAttributes = async (authToken: string, tableId: number): Promise<Attribute[]> => {
    const sets = await attributeSetIds(authToken, tableId);
    if(sets.length === 0) return [];
    const uses = await queryAllModels(authToken, "m_attributeuse", { select: ["M_Attribute_ID"],
        filter: [`M_AttributeSet_ID in (${sets.join(",")})`], orderBy: ["M_AttributeSet_ID", "SeqNo", "M_Attribute_ID"] });
    const ids = [...new Set(uses.flatMap((use) => lookupId(use.values.M_Attribute_ID) ?? []))];
    const attributes = await getAttributes(authToken, ids);
    return ids.flatMap((id) => attributes.get(id) ?? []);
}

// A record's attribute value (AD_TableAttribute).
export interface RecordAttribute extends StoredAttribute {
    id: number;
}

export const getRecordAttributes = async (authToken: string, tableId: number, recordId: number): Promise<RecordAttribute[]> =>
    (await queryAllModels(authToken, "ad_tableattribute", {
        filter: [`AD_Table_ID eq ${tableId} and Record_ID eq ${recordId}`], orderBy: ["AD_TableAttribute_ID"] }))
        .map((record) => ({ ...toStoredAttribute(record), id: record.id }));

// `values` undefined deletes the attribute's row; `id` undefined makes one.
export const saveRecordAttribute = async (authToken: string, tableId: number, recordId: number, attributeId: number,
                                          id: number | undefined, values: ModelValues | undefined): Promise<void> => {
    if(!values) {
        if(id !== undefined) await deleteRecord(authToken, "ad_tableattribute", id);
    }
    else if(id !== undefined) await updateRecord(authToken, "ad_tableattribute", id, values);
    else await createRecord(authToken, "ad_tableattribute", { ...values, AD_Table_ID: tableId, Record_ID: recordId, M_Attribute_ID: attributeId });
}

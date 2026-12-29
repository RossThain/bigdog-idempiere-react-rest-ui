import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {getRecordsById} from "./exportReferences";
import {ACTIVE_OR_NOT, queryAllModels, queryModel, type ModelValues} from "./models";
import {lookupId, optionalString, type RawObject} from "./raw";
import type {ModelRecord, RecordValue} from "./types";
import {includedRoles} from "./userQueries";

// M_Attribute.AttributeValueType: a list, a number, a text, a date, a dictionary reference, or
// several values of a list.
export type AttributeType = "L" | "N" | "S" | "D" | "R" | "C";

// A product or record attribute (M_Attribute).
export interface Attribute {
    id: number;
    name: string;
    description?: string;
    type: AttributeType;
    // Its value is each instance's; else the product's.
    instance: boolean;
    mandatory: boolean;
    // For a dictionary reference: what the value is, as a column's.
    referenceId?: number;
    referenceValueId?: number;
    validationRuleId?: number;
    // The values of a list (M_AttributeValue), by their search key.
    choices: { id: number; name: string }[];
}

export interface AttributeSet {
    id: number;
    instance: boolean;
    lot: boolean;
    lotMandatory: boolean;
    serNo: boolean;
    serNoMandatory: boolean;
    guaranteeDate: boolean;
    guaranteeDateMandatory: boolean;
    guaranteeDays: number;
    // What goes round a lot or serial number in the instance's description.
    lotStart: string;
    lotEnd: string;
    serNoStart: string;
    serNoEnd: string;
    // In SeqNo order.
    attributes: Attribute[];
}

// An attribute's value as stored (M_AttributeInstance, AD_TableAttribute).
export interface StoredAttribute {
    uid?: string;
    attributeId: number;
    value?: string;
    number?: number;
    date?: string;
    choiceId?: number;
    // Several values: their ids, comma separated.
    choiceIds?: string;
}

export interface AttributeSetInstance {
    // 0 for a new one.
    id: number;
    attributeSetId: number;
    description: string;
    lot: string;
    lotId?: number;
    serNo: string;
    guaranteeDate?: string;
    values: StoredAttribute[];
}

const text = (value: RecordValue | undefined): string => {
    if(value === null || value === undefined) return "";
    return String(typeof value === "object" ? value.id : value);
}

const flag = (record: ModelRecord, column: string) => record.values[column] === true;

const byIds = (ids: number[]) => `(${[...new Set(ids)].join(",")})`;

// Attributes by id, with the values of those that are lists; the order isn't kept.
export const getAttributes = async (authToken: string, ids: number[]): Promise<Map<number, Attribute>> => {
    if(ids.length === 0) return new Map();
    const [ attributes, choices ] = await Promise.all([
        queryAllModels(authToken, "m_attribute", { filter: [`M_Attribute_ID in ${byIds(ids)}`], orderBy: ["M_Attribute_ID"] }),
        queryAllModels(authToken, "m_attributevalue", { select: ["Name", "M_Attribute_ID"],
            filter: [`M_Attribute_ID in ${byIds(ids)}`], orderBy: ["Value", "M_AttributeValue_ID"] }),
    ]);
    return new Map(attributes.map(({ id, values }) => [id, {
        id,
        name: String(values.Name ?? ""),
        description: optionalString(values.Description),
        type: text(values.AttributeValueType) as AttributeType,
        instance: values.IsInstanceAttribute === true,
        mandatory: values.IsMandatory === true,
        referenceId: lookupId(values.AD_Reference_ID),
        referenceValueId: lookupId(values.AD_Reference_Value_ID),
        validationRuleId: lookupId(values.AD_Val_Rule_ID),
        choices: choices.filter((choice) => lookupId(choice.values.M_Attribute_ID) === id)
            .map((choice) => ({ id: choice.id, name: String(choice.values.Name ?? "") })),
    }]));
}

// The attributes of a set in use, in order (M_AttributeUse).
export const getSetAttributes = async (authToken: string, attributeSetId: number): Promise<Attribute[]> => {
    const ids = (await queryAllModels(authToken, "m_attributeuse", { select: ["M_Attribute_ID"],
        filter: [`M_AttributeSet_ID eq ${attributeSetId}`], orderBy: ["SeqNo", "M_Attribute_ID"] }))
        .flatMap((use) => lookupId(use.values.M_Attribute_ID) ?? []);
    const attributes = await getAttributes(authToken, ids);
    return ids.flatMap((id) => attributes.get(id) ?? []);
}

export const getAttributeSet = async (authToken: string, id: number): Promise<AttributeSet | undefined> => {
    const [ page, attributes ] = await Promise.all([
        queryModel(authToken, "m_attributeset", { filter: [`M_AttributeSet_ID eq ${id} and ${ACTIVE_OR_NOT}`] }),
        getSetAttributes(authToken, id),
    ]);
    const record = page.records[0];
    if(!record) return undefined;
    // MAttributeSet's own when the set doesn't give one character of its own.
    const mark = (column: string, standard: string) => {
        const own = String(record.values[column] ?? "");
        return own.length === 1 && own !== " " ? own : standard;
    };
    return {
        id,
        instance: attributes.some((attribute) => attribute.instance) || flag(record, "IsInstanceAttribute"),
        lot: flag(record, "IsLot"),
        lotMandatory: flag(record, "IsLotMandatory"),
        serNo: flag(record, "IsSerNo"),
        serNoMandatory: flag(record, "IsSerNoMandatory"),
        guaranteeDate: flag(record, "IsGuaranteeDate"),
        guaranteeDateMandatory: flag(record, "IsGuaranteeDateMandatory"),
        guaranteeDays: Number(record.values.GuaranteeDays ?? 0),
        lotStart: mark("LotCharSOverwrite", "\u00ab"),
        lotEnd: mark("LotCharEOverwrite", "\u00bb"),
        serNoStart: mark("SerNoCharSOverwrite", "#"),
        serNoEnd: mark("SerNoCharEOverwrite", ""),
        attributes,
    };
}

export const toStoredAttribute = ({ uid, values }: ModelRecord): StoredAttribute => ({
    uid,
    attributeId: lookupId(values.M_Attribute_ID) ?? 0,
    value: optionalString(values.Value),
    number: typeof values.ValueNumber === "number" ? values.ValueNumber : undefined,
    date: optionalString(values.ValueDate),
    choiceId: lookupId(values.M_AttributeValue_ID),
    choiceIds: optionalString(values.ValueMultipleSelection),
});

export const getAttributeSetInstance = async (authToken: string, id: number): Promise<AttributeSetInstance | undefined> => {
    const [ page, values ] = await Promise.all([
        queryModel(authToken, "m_attributesetinstance", { filter: [`M_AttributeSetInstance_ID eq ${id} and ${ACTIVE_OR_NOT}`],
            select: ["M_AttributeSet_ID", "Description", "Lot", "M_Lot_ID", "SerNo", "GuaranteeDate"] }),
        queryAllModels(authToken, "m_attributeinstance", { filter: [`M_AttributeSetInstance_ID eq ${id} and ${ACTIVE_OR_NOT}`],
            orderBy: ["M_Attribute_ID"] }),
    ]);
    const record = page.records[0]?.values;
    return record && {
        id,
        attributeSetId: lookupId(record.M_AttributeSet_ID) ?? 0,
        description: String(record.Description ?? ""),
        lot: String(record.Lot ?? ""),
        lotId: lookupId(record.M_Lot_ID),
        serNo: String(record.SerNo ?? ""),
        guaranteeDate: optionalString(record.GuaranteeDate),
        values: values.map(toStoredAttribute),
    };
}

export const getProductAttributeSetId = async (authToken: string, productId: number): Promise<number | undefined> =>
    lookupId((await getRecordsById(authToken, "M_Product", ["M_AttributeSet_ID"], [productId])).get(productId)?.M_AttributeSet_ID);

export const getProductLots = async (authToken: string, productId: number): Promise<{ id: number; name: string }[]> =>
    (await queryAllModels(authToken, "m_lot", { select: ["Name"], filter: [`M_Product_ID eq ${productId}`], orderBy: ["Name", "M_Lot_ID"] }))
        .map((lot) => ({ id: lot.id, name: String(lot.values.Name ?? "") }));

// The set's instances that hold product attributes, for a product to choose from
// (`MAttributeSetInstance.getWithProductAttributeKeyNamePairs`).
export const getProductInstances = async (authToken: string, set: AttributeSet): Promise<{ id: number; name: string }[]> => {
    const attributeIds = set.attributes.filter((attribute) => !attribute.instance).map((attribute) => attribute.id);
    if(attributeIds.length === 0) return [];
    const used = await queryAllModels(authToken, "m_attributeinstance", { select: ["M_AttributeSetInstance_ID"],
        filter: [`M_Attribute_ID in ${byIds(attributeIds)}`], orderBy: ["M_AttributeSetInstance_ID"] });
    const found = await getRecordsById(authToken, "M_AttributeSetInstance", ["Description", "M_AttributeSet_ID"],
        used.flatMap((record) => lookupId(record.values.M_AttributeSetInstance_ID) ?? []));
    return [...found].filter(([, values]) => lookupId(values.M_AttributeSet_ID) === set.id)
        .map(([id, values]) => ({ id, name: String(values.Description ?? "") }));
}

// Saves an instance with its attributes' values, all or nothing: the server saves a record and its
// child records in one transaction. Gives its id and the description the server kept.
export const saveAttributeSetInstance = async (authToken: string, id: number, values: ModelValues,
                                               attributes: ModelValues[]): Promise<{ id: number; description: string }> => {
    const url = `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/m_attributesetinstance`;
    const options = { headers: { "Accept": "application/json", "Content-Type": "application/json", "Authorization": "Bearer " + authToken } };
    const body = { ...values, "M_AttributeInstance": attributes };
    const { data } = id > 0 ? await HttpClient.put<RawObject>(`${url}/${id}`, body, options) : await HttpClient.post<RawObject>(url, body, options);
    const saved = data.id as number;
    return { id: saved, description: String(data.Description ?? saved) };
}

// AD_Window_ID of Attribute Set Instance: a role's access to it is its access to the dialog
// (`WPAttributeDialog.validadeRoleAccess`).
const INSTANCE_WINDOW = 358;

// "none" when the role can't open the dialog, "read" when it may only choose. A role that may not
// read window access gets "write": the server still checks what it saves.
export const getAttributeAccess = async (authToken: string, roleId: number): Promise<"none" | "read" | "write"> => {
    try {
        const roles = [roleId, ...await includedRoles(authToken, roleId)];
        const { records } = await queryModel(authToken, "ad_window_access", { select: ["IsReadWrite"],
            filter: [`AD_Window_ID eq ${INSTANCE_WINDOW} and AD_Role_ID in ${byIds(roles)}`] });
        if(records.length === 0) return "none";
        return records.some((record) => flag(record, "IsReadWrite")) ? "write" : "read";
    } catch {
        return "write";
    }
}

// A product's stock of one instance in one locator (M_Storage, its material policy dates added up).
export interface InstanceStock {
    instanceId: number;
    description: string;
    lot: string;
    serNo: string;
    guaranteeDate?: string;
    locator: { id: number; name: string };
    warehouseId?: number;
    onHand: number;
    reserved: number;
    ordered: number;
}

export const getInstanceStock = async (authToken: string, productId: number): Promise<InstanceStock[]> => {
    const rows = await queryAllModels(authToken, "m_storage", {
        select: ["M_AttributeSetInstance_ID", "M_Locator_ID", "QtyOnHand", "QtyReserved", "QtyOrdered"],
        filter: [`M_Product_ID eq ${productId}`], orderBy: ["M_Locator_ID", "M_AttributeSetInstance_ID"] });
    const ids = (column: string) => rows.flatMap((row) => lookupId(row.values[column]) ?? []);
    const [ instances, locators ] = await Promise.all([
        getRecordsById(authToken, "M_AttributeSetInstance", ["Description", "Lot", "SerNo", "GuaranteeDate"], ids("M_AttributeSetInstance_ID")),
        getRecordsById(authToken, "M_Locator", ["Value", "M_Warehouse_ID"], ids("M_Locator_ID")),
    ]);
    const stock = new Map<string, InstanceStock>();
    for(const { values } of rows) {
        const instanceId = lookupId(values.M_AttributeSetInstance_ID) ?? 0;
        const locatorId = lookupId(values.M_Locator_ID) ?? 0;
        const key = `${instanceId}:${locatorId}`;
        const instance = instances.get(instanceId);
        const entry = stock.get(key) ?? {
            instanceId,
            description: String(instance?.Description ?? ""),
            lot: String(instance?.Lot ?? ""),
            serNo: String(instance?.SerNo ?? ""),
            guaranteeDate: optionalString(instance?.GuaranteeDate),
            locator: { id: locatorId, name: String(locators.get(locatorId)?.Value ?? "") },
            warehouseId: lookupId(locators.get(locatorId)?.M_Warehouse_ID),
            onHand: 0, reserved: 0, ordered: 0,
        };
        entry.onHand += Number(values.QtyOnHand ?? 0);
        entry.reserved += Number(values.QtyReserved ?? 0);
        entry.ordered += Number(values.QtyOrdered ?? 0);
        stock.set(key, entry);
    }
    return [...stock.values()];
}

// What limits which stock a business partner takes, and what a product's shelf life is counted from.
export interface ShelfLife {
    productName: string;
    guaranteeDays: number;
    guaranteeDaysMin: number;
    // The partner's least remaining shelf life, in % and in days; 0 for none.
    minPercent: number;
    minDays: number;
}

export const getShelfLife = async (authToken: string, productId: number, partnerId: number): Promise<ShelfLife> => {
    const [ products, partners, partnerProducts ] = await Promise.all([
        getRecordsById(authToken, "M_Product", ["Name", "GuaranteeDays", "GuaranteeDaysMin"], [productId]),
        partnerId > 0 ? getRecordsById(authToken, "C_BPartner", ["ShelfLifeMinPct"], [partnerId]) : undefined,
        partnerId > 0 ? queryModel(authToken, "c_bpartner_product", { select: ["ShelfLifeMinDays"],
            filter: [`C_BPartner_ID eq ${partnerId} and M_Product_ID eq ${productId}`] }) : undefined,
    ]);
    const product = products.get(productId);
    return {
        productName: String(product?.Name ?? ""),
        guaranteeDays: Number(product?.GuaranteeDays ?? 0),
        guaranteeDaysMin: Number(product?.GuaranteeDaysMin ?? 0),
        minPercent: Number(partners?.get(partnerId)?.ShelfLifeMinPct ?? 0),
        minDays: Number(partnerProducts?.records[0]?.values.ShelfLifeMinDays ?? 0),
    };
}

// Whether a document type's lines take stock from any warehouse: receipts and cost adjustments.
export const takesAnyWarehouse = async (authToken: string, documentTypeId: number): Promise<boolean> => {
    const type = (await getRecordsById(authToken, "C_DocType", ["DocBaseType", "DocSubTypeInv"], [documentTypeId])).get(documentTypeId);
    return text(type?.DocBaseType) === "MMR" || text(type?.DocSubTypeInv) === "CA";
}

export const getWarehouseName = async (authToken: string, warehouseId: number): Promise<string> =>
    String((await getRecordsById(authToken, "M_Warehouse", ["Name"], [warehouseId])).get(warehouseId)?.Name ?? "");

export const getLocatorWarehouse = async (authToken: string, locatorId: number): Promise<number | undefined> =>
    lookupId((await getRecordsById(authToken, "M_Locator", ["M_Warehouse_ID"], [locatorId])).get(locatorId)?.M_Warehouse_ID);

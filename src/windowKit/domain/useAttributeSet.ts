import {useCallback, useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {CTX} from "../../env/context";
import {getAttributeAccess, getAttributeSet, getAttributeSetInstance, getProductAttributeSetId, getProductInstances, getProductLots,
    saveAttributeSetInstance, type Attribute, type AttributeSet, type AttributeSetInstance} from "../../rest/attributeSets";
import type {RecordValue} from "../../rest/types";
import {attributeColumns, attributeValue, describeInstance, missingAttributes, storedAttribute, type AttributeValues} from "./attributes";
import {contextText} from "./fieldValue";
import {t} from "../../registry/translate";

interface Opened {
    // The field's instance, 0 for none.
    instanceId: number;
    productId: number;
    productWindow: boolean;
    // The record's own attribute set (the product window's), 0 for none: else the instance's or the product's.
    setId: number;
    locale?: string;
}

interface Named {
    id: number;
    name: string;
}

interface Loaded {
    set: AttributeSet;
    // Those the dialog edits: the instance's, or the product's in the product window.
    attributes: Attribute[];
    lots: Named[];
    productInstances: Named[];
    canWrite: boolean;
}

const newInstance = (attributeSetId: number): AttributeSetInstance =>
    ({ id: 0, attributeSetId, description: "", lot: "", serNo: "", values: [] });

const valuesOf = (attributes: Attribute[], instance: AttributeSetInstance): AttributeValues => Object.fromEntries(
    attributes.map((attribute) => [attribute.id, attributeValue(attribute, instance.values.find((value) => value.attributeId === attribute.id))]));

const inDays = (days: number): string => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// What the dialog opens with, or ZK's message for why it can't.
const load = async (opened: Opened, roleId: number): Promise<Loaded & { instance: AttributeSetInstance }> =>
    runEnvRequest(async (authToken) => {
        const [ access, existing ] = await Promise.all([
            getAttributeAccess(authToken, roleId),
            opened.instanceId > 0 ? getAttributeSetInstance(authToken, opened.instanceId) : undefined,
        ]);
        if(access === "none") throw new Error("With your current role and settings, you cannot view this information");
        const setId = opened.setId || existing?.attributeSetId || (opened.productId ? await getProductAttributeSetId(authToken, opened.productId) : 0);
        const set = setId ? await getAttributeSet(authToken, setId) : undefined;
        if(!set) throw new Error("No Product Attribute Set defined");
        if(!opened.productWindow && !set.instance) throw new Error("Product Attribute Set has no Instance attributes (e.g. Serial No)");
        const attributes = set.attributes.filter((attribute) => attribute.instance !== opened.productWindow);
        if(attributes.length === 0 && (opened.productWindow || (!set.lot && !set.serNo && !set.guaranteeDate))) {
            throw new Error("No Product Attribute Information");
        }
        const [ lots, productInstances ] = await Promise.all([
            set.lot && !opened.productWindow ? getProductLots(authToken, opened.productId) : [],
            opened.productWindow ? getProductInstances(authToken, set) : [],
        ]);
        const fresh = newInstance(set.id);
        if(set.guaranteeDate && set.guaranteeDays > 0) fresh.guaranteeDate = inDays(set.guaranteeDays);
        return { set, attributes, lots, productInstances, canWrite: access === "write", instance: existing ?? fresh };
    });

// The attribute dialog's state: the set, the instance shown and its values, and saving it.
const useAttributeSet = (props: Opened) => {
    // What it was opened for doesn't change behind it.
    const [ opened ] = useState(props);
    const roleId = useEnv((state) => Number(contextText(state.context[CTX.roleId])));
    const [ loaded, setLoaded ] = useState<Loaded>();
    const [ instance, setInstance ] = useState<AttributeSetInstance>(() => newInstance(0));
    const [ values, setValues ] = useState<AttributeValues>({});
    const [ editing, setEditing ] = useState(false);
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();

    const failed = useCallback((e: unknown) => setError(idempiere.restError(e).message), []);

    useEffect(() => {
        let cancelled = false;
        load(opened, roleId).then(({ instance: shown, ...read }) => {
            if(cancelled) return;
            setLoaded(read);
            setInstance(shown);
            setValues(valuesOf(read.attributes, shown));
            setEditing(shown.id === 0 && read.canWrite);
        }).catch((e: unknown) => { if(!cancelled) failed(e); });
        return () => { cancelled = true; };
    }, [opened, roleId, failed]);

    const attributes = loaded?.attributes ?? [];
    return {
        set: loaded?.set,
        attributes,
        lots: loaded?.lots ?? [],
        productInstances: loaded?.productInstances ?? [],
        canWrite: loaded?.canWrite ?? false,
        instance, values, editing, busy, error,
        setEditing,
        setValue: (attributeId: number, value: RecordValue) => setValues((current) => ({ ...current, [attributeId]: value })),
        change: (changed: Partial<AttributeSetInstance>) => setInstance((current) => ({ ...current, ...changed })),
        // An attribute's value by its name, for another's validation rule; undefined when it is none.
        resolve: (name: string): string | undefined => {
            const attribute = attributes.find((candidate) => candidate.name === name);
            return attribute && contextText(values[attribute.id]);
        },
        // The product window's: shows another of the set's instances, to share it.
        openInstance: (id: number) => {
            setBusy(true);
            setError(undefined);
            runEnvRequest((authToken) => getAttributeSetInstance(authToken, id))
                .then((read) => {
                    if(!read) return;
                    setInstance(read);
                    setValues(valuesOf(attributes, read));
                    setEditing(false);
                })
                .catch(failed)
                .finally(() => setBusy(false));
        },
        startNew: () => {
            setInstance(newInstance(loaded?.set.id ?? 0));
            setValues({});
            setError(undefined);
            setEditing(true);
        },
        // Undefined when it wasn't saved, the reason shown.
        save: async (): Promise<{ id: number; description: string } | undefined> => {
            if(!loaded) return undefined;
            const { set } = loaded;
            const missing = missingAttributes(set, attributes, instance, values, opened.productWindow);
            if(missing.length > 0) {
                setError(`${t("Fill mandatory fields:")} ${missing.join(", ")}`);
                return undefined;
            }
            const edited = attributes.map((attribute) => ({ ...storedAttribute(attribute, values[attribute.id] ?? null),
                uid: instance.values.find((value) => value.attributeId === attribute.id)?.uid }));
            // The instance's other attributes stay, and are in its description.
            const others = instance.values.filter((value) => !edited.some((changed) => changed.attributeId === value.attributeId));
            setBusy(true);
            setError(undefined);
            try {
                const columns = {
                    M_AttributeSet_ID: set.id,
                    Description: describeInstance(set, { ...instance, values: [...edited, ...others] }, opened.locale) || null,
                    ...!opened.productWindow && set.lot ? { Lot: instance.lot || null, M_Lot_ID: instance.lotId ?? 0 } : {},
                    ...!opened.productWindow && set.serNo ? { SerNo: instance.serNo || null } : {},
                    ...!opened.productWindow && set.guaranteeDate ? { GuaranteeDate: instance.guaranteeDate ?? null } : {},
                };
                return await runEnvRequest((authToken) => saveAttributeSetInstance(authToken, instance.id, columns, edited.map(attributeColumns)));
            } catch(e) {
                failed(e);
                return undefined;
            } finally {
                setBusy(false);
            }
        },
    };
}

export default useAttributeSet;

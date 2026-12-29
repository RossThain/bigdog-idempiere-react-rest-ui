import {createRecord, queryModel, updateRecord} from "./models";
import {lookupId} from "./raw";
import type {ModelRecord} from "./types";

// An accounting schema, and the elements its account combinations are made of, in order.
export interface AccountSchema {
    id: number;
    name: string;
    hasAlias: boolean;
    elements: { type: string; name: string; mandatory: boolean }[];
}

// An account combination (C_ValidCombination).
export interface AccountCombination {
    id: number;
    combination: string;
    alias: string;
}

export const getAccountSchema = async (authToken: string, id: number): Promise<AccountSchema | undefined> => {
    const [ schema, elements ] = await Promise.all([
        queryModel(authToken, "c_acctschema", { select: ["Name", "HasAlias"], filter: [`C_AcctSchema_ID eq ${id}`], top: 1 }),
        queryModel(authToken, "c_acctschema_element", { select: ["ElementType", "Name", "IsMandatory"], orderBy: ["SeqNo"],
            filter: [`C_AcctSchema_ID eq ${id} and IsActive eq true`] }),
    ]);
    const found = schema.records[0];
    if(!found) return undefined;
    return {
        id, name: String(found.values.Name ?? ""), hasAlias: found.values.HasAlias === true,
        elements: elements.records.map(({ values }) => ({
            type: typeof values.ElementType === "object" && values.ElementType ? String(values.ElementType.id) : "",
            name: String(values.Name ?? ""), mandatory: values.IsMandatory === true,
        })),
    };
}

// The client's primary schema, for a record that names none.
export const getPrimarySchemaId = async (authToken: string, clientId: number): Promise<number | undefined> => {
    const { records } = await queryModel(authToken, "ad_clientinfo", { select: ["C_AcctSchema1_ID"],
        filter: [`AD_Client_ID eq ${clientId}`], top: 1 });
    return lookupId(records[0]?.values.C_AcctSchema1_ID);
}

const toCombination = (record: ModelRecord): AccountCombination => ({
    id: record.id, combination: String(record.values.Combination ?? ""), alias: String(record.values.Alias ?? ""),
});

export const getCombinations = async (authToken: string, filter: string, top: number): Promise<AccountCombination[]> =>
    (await queryModel(authToken, "c_validcombination", { select: ["Combination", "Alias"], filter: [filter], top })).records.map(toCombination);

// The combination of these elements, by column: the one there is, with its alias changed, else a new one.
export const saveCombination = async (authToken: string, schemaId: number, elements: Record<string, number | null>,
                                      alias: string | undefined): Promise<AccountCombination> => {
    const filter = [`C_AcctSchema_ID eq ${schemaId}`, ...Object.entries(elements).map(([column, id]) => `${column} eq ${id}`)].join(" and ");
    const [ existing ] = await getCombinations(authToken, filter, 1);
    if(existing) {
        if(alias === undefined || alias === existing.alias) return existing;
        await updateRecord(authToken, "c_validcombination", existing.id, { Alias: alias || null });
        return { ...existing, alias };
    }
    const id = await createRecord(authToken, "c_validcombination", { C_AcctSchema_ID: schemaId,
        ...Object.fromEntries(Object.entries(elements).filter(([, value]) => value !== null)), ...(alias ? { Alias: alias } : {}) });
    const [ created ] = await getCombinations(authToken, `C_ValidCombination_ID eq ${id}`, 1);
    return created;
}

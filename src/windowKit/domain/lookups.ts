// Lookup sources and validation rule code, read once per field and rule while the app runs: they
// are dictionary data.

import runEnvRequest from "../../env/runEnvRequest";
import {getLookupSource, getValidationRuleCode, ruleVariables, type LookupSource} from "../../rest/lookups";
import type {FieldDefinition} from "../../rest/types";
import type {VariableResolver} from "./logicEvaluator";

const once = <K, V>(cache: Map<K, Promise<V>>, key: K, read: () => Promise<V>): Promise<V> => {
    let value = cache.get(key);
    if(!value) {
        value = read();
        // A failed read is tried again next time.
        value.catch(() => cache.delete(key));
        cache.set(key, value);
    }
    return value;
}

// A source depends only on these, so fields and process parameters that share them share it. Their
// ids can't key it: an AD_Field_ID and an AD_Process_Para_ID may be the same number.
const sourceKey = (field: FieldDefinition) => `${field.displayType}:${field.referenceValueId ?? ""}:${field.columnName}`;

const sources = new Map<string, Promise<LookupSource | undefined>>();
const rules = new Map<number, Promise<string[]>>();

export const lookupSource = (field: FieldDefinition) =>
    once(sources, sourceKey(field), () => runEnvRequest((authToken) => getLookupSource(authToken, field)));

// The context variables of the field's validation rule; none without one.
export const ruleContextVariables = (ruleId: number | undefined): Promise<string[]> =>
    ruleId === undefined ? Promise.resolve([])
        : once(rules, ruleId, () => runEnvRequest((authToken) => getValidationRuleCode(authToken, ruleId)).then(ruleVariables));

// The values a rule needs, from the record and the window and login context. Login (#) and
// preference ($) variables are left to the server, which has them in the session.
export const ruleContext = (variables: string[], resolve: VariableResolver): Record<string, string> =>
    Object.fromEntries(variables
        .filter((name) => !name.startsWith("#") && !name.startsWith("$"))
        .map((name) => [name, resolve(name)])
        .filter((entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== ""));

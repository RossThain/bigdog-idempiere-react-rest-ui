import {useCallback, useEffect, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {contextNumber, CTX} from "../../env/context";
import {clientFilter} from "../../rest/whereClause";
import {searchLookup, type LookupChoice, type LookupSource} from "../../rest/lookups";
import type {FieldDefinition} from "../../rest/types";
import type {VariableResolver} from "./logicEvaluator";
import {lookupSource, ruleContext, ruleContextVariables} from "./lookups";

export interface Lookup {
    // Undefined while loading; null when the field's choices can't be read here (a reference
    // with a where clause `/models` can't apply, or no source).
    source: LookupSource | null | undefined;
    // The context the rule is applied with, as a key: choices change when it does.
    contextKey: string;
    search: (text: string | undefined, top: number, narrow?: string) => Promise<LookupChoice[]>;
    // The record with this key, if it passes the validation rule: undefined when it doesn't.
    check: (id: number) => Promise<LookupChoice | undefined>;
}

// A lookup field's source, and a search for its choices under the field's validation rule with
// the record's current values.
const useLookup = (field: FieldDefinition, resolve: VariableResolver | undefined, enabled: boolean): Lookup => {
    const [ source, setSource ] = useState<LookupSource | null>();
    const [ variables, setVariables ] = useState<string[]>();
    useEffect(() => {
        if(!enabled) return;
        let cancelled = false;
        Promise.all([lookupSource(field), ruleContextVariables(field.validationRuleId)])
            .then(([read, names]) => {
                if(cancelled) return;
                const clientId = contextNumber(useEnv.getState().context, CTX.clientId);
                setSource(read?.whereFilter !== undefined && clientId !== undefined
                    ? { ...read, whereFilter: clientFilter(read.whereFilter, clientId) } : null);
                setVariables(names);
            })
            .catch(() => { if(!cancelled) setSource(null); });
        return () => { cancelled = true; };
    }, [field, enabled]);

    const context = variables && resolve ? ruleContext(variables, resolve) : {};
    const contextKey = JSON.stringify(context);
    const search = useCallback((text: string | undefined, top: number, narrow?: string) => {
        if(!source) return Promise.resolve([]);
        return runEnvRequest((authToken) => searchLookup(authToken, source, {
            text, top, narrow, validationRuleId: field.validationRuleId, context: JSON.parse(contextKey),
        }));
    }, [source, field.validationRuleId, contextKey]);
    const check = useCallback((id: number) => {
        if(!source) return Promise.resolve(undefined);
        return runEnvRequest((authToken) => searchLookup(authToken, source, {
            id, top: 1, validationRuleId: field.validationRuleId, context: JSON.parse(contextKey),
        })).then((found) => found[0]);
    }, [source, field.validationRuleId, contextKey]);

    return { source: enabled ? source : null, contextKey, search, check };
}

export default useLookup;

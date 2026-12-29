import {useEffect, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {contextNumber, CTX} from "../../env/context";
import {getAccountSchema, getPrimarySchemaId, type AccountSchema} from "../../rest/accounts";

// Read once per client and schema while the app runs: they hardly ever change.
const schemas = new Map<string, Promise<AccountSchema | undefined>>();

const readSchema = (clientId: number, schemaId: number) => {
    const key = `${clientId}:${schemaId}`;
    let schema = schemas.get(key);
    if(!schema) {
        schema = runEnvRequest(async (authToken) => {
            const id = schemaId || await getPrimarySchemaId(authToken, clientId);
            return id ? getAccountSchema(authToken, id) : undefined;
        });
        // A failed read is tried again next time.
        schema.catch(() => schemas.delete(key));
        schemas.set(key, schema);
    }
    return schema;
}

// An accounting schema, the client's own with 0; undefined until it is read, or when it can't be.
const useAccountSchema = (schemaId: number, enabled: boolean): AccountSchema | undefined => {
    const clientId = useEnv((state) => contextNumber(state.context, CTX.clientId) ?? 0);
    const [ loaded, setLoaded ] = useState<{ schemaId: number; schema?: AccountSchema }>();
    useEffect(() => {
        if(!enabled) return;
        let cancelled = false;
        readSchema(clientId, schemaId).then((schema) => { if(!cancelled) setLoaded({ schemaId, schema }); }).catch(() => undefined);
        return () => { cancelled = true; };
    }, [clientId, schemaId, enabled]);
    return loaded?.schemaId === schemaId ? loaded.schema : undefined;
}

export default useAccountSchema;

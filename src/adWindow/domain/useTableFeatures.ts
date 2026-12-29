import {useEffect, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {CTX} from "../../env/context";
import {contextText} from "../../windowKit/domain/fieldValue";
import {canLockRecords} from "../../rest/recordAccess";
import {hasRecordAttributes} from "../../rest/recordAttributes";

// What a read gives for a key (a table, a role); undefined until it is read, or when it fails.
const useRead = <T,>(key: number | undefined, read: (authToken: string, key: number) => Promise<T>): T | undefined => {
    const [ found, setFound ] = useState<{ key: number; value?: T }>();
    useEffect(() => {
        if(key === undefined) return;
        let cancelled = false;
        runEnvRequest((authToken) => read(authToken, key))
            .then((value) => { if(!cancelled) setFound({ key, value }); })
            .catch(() => { if(!cancelled) setFound({ key }); });
        return () => { cancelled = true; };
    }, [key, read]);
    return found?.key === key ? found?.value : undefined;
}

// The toolbar buttons that depend on the tab's table and the role: AttributeForm, for a table whose
// records have attributes, and Lock, for a role that may lock records.
const useTableFeatures = (tableId: number | undefined) => {
    const roleId = useEnv((state) => Number(contextText(state.context[CTX.roleId])));
    return { attributes: useRead(tableId, hasRecordAttributes) ?? false, lock: useRead(roleId, canLockRecords) ?? false };
}

export default useTableFeatures;

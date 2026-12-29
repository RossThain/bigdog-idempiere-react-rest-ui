import {useEffect, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {CTX} from "../../env/context";
import {contextText} from "../../windowKit/domain/fieldValue";
import {getImportTemplates, type ImportTemplate} from "../../rest/importTemplates";

const NONE: ImportTemplate[] = [];

// The import templates the role may use in a tab; none until they are read, or for a role that may
// not read them.
const useImportTemplates = (tabId: number | undefined): ImportTemplate[] => {
    const context = useEnv((state) => state.context);
    const clientId = Number(contextText(context[CTX.clientId]));
    const roleId = Number(contextText(context[CTX.roleId]));
    const [ read, setRead ] = useState<{ tabId: number; templates: ImportTemplate[] }>();

    useEffect(() => {
        if(tabId === undefined) return;
        let cancelled = false;
        runEnvRequest((authToken) => getImportTemplates(authToken, tabId, clientId, roleId))
            .catch(() => NONE)
            .then((templates) => { if(!cancelled) setRead({ tabId, templates }); });
        return () => { cancelled = true; };
    }, [tabId, clientId, roleId]);

    return read && read.tabId === tabId ? read.templates : NONE;
}

export default useImportTemplates;

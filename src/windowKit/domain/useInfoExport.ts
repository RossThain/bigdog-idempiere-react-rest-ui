import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {CTX} from "../../env/context";
import {canExport} from "../../rest/exportAccess";
import {getAllInfoRecords, type InfoQuery} from "../../rest/info";
import type {InfoDefinition} from "../../rest/types";
import {contextText} from "./fieldValue";
import saveFile from "./saveFile";
import {toXlsx} from "./xlsxExport";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// ZK's info window Export (`InfoWindow.XlsxExporter`): everything the last search found, not only the
// page shown, in the columns shown. `allowed` is false until the role is known to be able to.
const useInfoExport = (definition: InfoDefinition | undefined, query: InfoQuery | undefined) => {
    const roleId = useEnv((state) => Number(contextText(state.context[CTX.roleId])));
    const [ allowed, setAllowed ] = useState(false);
    const [ exporting, setExporting ] = useState(false);
    const [ error, setError ] = useState<string>();
    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => canExport(authToken, roleId))
            .then((can) => { if(!cancelled) setAllowed(can); }, () => undefined);
        return () => { cancelled = true; };
    }, [roleId]);

    const run = () => {
        if(!definition || !query || exporting) return;
        setExporting(true);
        setError(undefined);
        runEnvRequest((authToken) => getAllInfoRecords(authToken, definition, query))
            .then((records) => saveFile(`${definition.name}.xlsx`,
                new Blob([toXlsx(definition.name, definition.columns, records)], { type: XLSX_TYPE })))
            .catch((e: unknown) => setError(idempiere.restError(e).message))
            .finally(() => setExporting(false));
    };
    return { allowed, exporting, error, run };
}

export default useInfoExport;

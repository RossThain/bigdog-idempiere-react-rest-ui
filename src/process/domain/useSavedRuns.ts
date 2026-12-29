import {useCallback, useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {contextString, CTX} from "../../env/context";
import {deleteRun, getStoredRuns, saveRun, type StoredParameter, type StoredReportOptions} from "../../rest/processRuns";
import type {ProcessDefinition} from "../../rest/types";
import {formatDateTime, toLocale} from "../../windowKit/domain/fieldValue";
import {offeredRuns, type OfferedRun} from "./storedParameters";

export interface SavedRuns {
    runs: OfferedRun[];
    busy: boolean;
    error?: string;
    // Saves over the one of this name, or a new one.
    save: (name: string, options: StoredReportOptions, parameters: StoredParameter[]) => void;
    remove: (run: OfferedRun) => Promise<boolean>;
}

const NO_RUNS: OfferedRun[] = [];

// The user's saved parameters for a process, and its last runs.
const useSavedRuns = ({ id: processId, isReport }: ProcessDefinition): SavedRuns => {
    const context = useEnv((state) => state.context);
    const clientId = Number(contextString(context, CTX.clientId) ?? 0);
    const userId = Number(contextString(context, CTX.userId) ?? 0);
    const locale = toLocale(contextString(context, CTX.language));
    const [ runs, setRuns ] = useState(NO_RUNS);
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    const read = useCallback(() => runEnvRequest((authToken) => getStoredRuns(authToken, { processId, clientId, userId }))
        .then(({ saved, ran, offered }) => offeredRuns(saved, ran, offered, isReport, (created) => formatDateTime(created, locale))),
    [processId, clientId, userId, isReport, locale]);
    useEffect(() => {
        let cancelled = false;
        // A role that can't read them has none to choose from.
        read().then((found) => { if(!cancelled) setRuns(found); }).catch(() => undefined);
        return () => { cancelled = true; };
    }, [read]);

    const change = async (work: () => Promise<void>): Promise<boolean> => {
        setBusy(true);
        setError(undefined);
        try {
            await work();
            setRuns(await read());
            return true;
        } catch(e) {
            setError(idempiere.restError(e).message);
            return false;
        } finally {
            setBusy(false);
        }
    };
    return {
        runs, busy, error,
        save: (name, options, parameters) => {
            const existing = runs.find((run) => !run.lastRun && run.label === name);
            void change(() => runEnvRequest((authToken) => saveRun(authToken, { processId, clientId, userId }, name, options, parameters, existing?.id)));
        },
        remove: (run) => change(() => runEnvRequest((authToken) => deleteRun(authToken, run.id))),
    };
}

export default useSavedRuns;

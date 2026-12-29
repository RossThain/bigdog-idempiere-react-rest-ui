import {useCallback, useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import {contextText} from "../../windowKit/domain/fieldValue";
import {CTX, type Context} from "../../env/context";
import {getProcessDefinition, runProcess, runProcessJob, type ProcessRun} from "../../rest/process";
import {getProcessPreferences} from "../../rest/preferences";
import {getProcessChoices, type ProcessChoices} from "../../rest/processRuns";
import {getLookupChoice} from "../../rest/lookups";
import {DISPLAY_TYPE, type ProcessDefinition, type ProcessParameter, type ProcessResult, type RecordValue} from "../../rest/types";
import type {RecordValues} from "../../windowKit/domain/fieldValue";
import {lookupSource} from "../../windowKit/domain/lookups";
import {parameterDefaults, parameterResolver, parameterStates, runParameters, startsAtOnce, todayText, toName} from "./parameterValues";
import {withStored} from "./storedParameters";
import type {StoredReportOptions, StoredRun} from "../../rest/processRuns";
import {t} from "../../registry/translate";

// How the process is to run, besides its parameters.
export interface RunOptions extends StoredReportOptions {
    asJob: boolean;
    // "E", "N" or "B": how the user hears that the job ended.
    notificationType?: string;
}

export interface ProcessModel {
    definition?: ProcessDefinition;
    loadError?: string;
    // What the panel offers besides the parameters.
    choices: ProcessChoices;
    values: RecordValues;
    setValue: (name: string, value: RecordValue) => void;
    options: RunOptions;
    setOptions: (options: Partial<RunOptions>) => void;
    // Takes a saved run's parameters and report options.
    applyRun: (run: StoredRun) => void;
    running: boolean;
    // What the last run gave, until `clearResult` or another run.
    result?: ProcessResult;
    runError?: string;
    // `changed`: options to run with from now on.
    run: (changed?: Partial<RunOptions>) => void;
    // Back to the parameters, with the values of the last run.
    clearResult: () => void;
}

// The record a process runs on, when a window opened it, and that window.
export type ProcessTarget = Pick<ProcessRun, "recordId" | "tableId"> & { windowId?: number };

const NO_OPTIONS: RunOptions = { asJob: false, isSummary: false };

// A process by its AD_Process_ID: its parameters with their defaults, and running it. `context`
// is what defaults and logic read besides the parameters: the login context, and a record's
// values when a window starts the process. `startAsked` is a window's Print, which runs a process
// that has nothing to ask straight away (`startsAtOnce`).
const useProcess = (processId: number | undefined, context: Context, target: ProcessTarget = {},
                    startAsked = false): ProcessModel => {
    const [ definition, setDefinition ] = useState<ProcessDefinition>();
    const [ readError, setReadError ] = useState<string>();
    const loadError = processId === undefined ? "No process to open" : readError;
    const [ choices, setChoices ] = useState<ProcessChoices>({});
    const [ values, setValues ] = useState<RecordValues>({});
    const [ options, setAllOptions ] = useState(NO_OPTIONS);
    const [ running, setRunning ] = useState(false);
    const [ result, setResult ] = useState<ProcessResult>();
    const [ runError, setRunError ] = useState<string>();

    // Read once when the process opens: the defaults are the context's at that moment.
    const [ openedWith ] = useState(context);
    const [ opened ] = useState(() => ({ target, startAsked }));

    const shown = { setRunning, setResult, setRunError };
    useEffect(() => {
        if(processId === undefined) return;
        let cancelled = false;
        const id = (name: string) => Number(contextText(openedWith[name]) || 0);
        Promise.all([
            runEnvRequest((authToken) => getProcessDefinition(authToken, processId)),
            // A role that can't read preferences has none.
            runEnvRequest((authToken) => getProcessPreferences(authToken, processId, id(CTX.clientId), id(CTX.organizationId), id(CTX.userId))).catch(() => []),
        ]).then(async ([ read, preferences ]) => {
            const [ defaults, offered ] = await Promise.all([
                withLookupNames(read.parameters, parameterDefaults(read.parameters, openedWith, todayText(), preferences, opened.target.windowId)),
                read.formId !== undefined ? {} : runEnvRequest((authToken) => getProcessChoices(authToken, read, id(CTX.roleId), id(CTX.userId))).catch(() => ({})),
            ]);
            if(cancelled) return;
            const { job } = offered as ProcessChoices;
            const startOptions = { ...NO_OPTIONS, asJob: job !== undefined && (job.forced || job.byDefault), notificationType: job?.notificationType };
            setDefinition(read);
            setValues(defaults);
            setChoices(offered);
            setAllOptions(startOptions);
            if(startsAtOnce(read, defaults, openedWith, todayText(), opened.startAsked)) {
                start(read, defaults, { ...startOptions, asJob: false }, opened.target, { setRunning, setResult, setRunError });
            }
        }).catch((error) => {
            if(!cancelled) setReadError(idempiere.restError(error).message);
        });
        return () => { cancelled = true; };
    }, [processId, openedWith, opened]);

    const setValue = (name: string, value: RecordValue) => {
        setValues((current) => ({ ...current, [name]: value }));
    };
    const setOptions = useCallback((changed: Partial<RunOptions>) => setAllOptions((current) => ({ ...current, ...changed })), []);

    const applyRun = (stored: StoredRun) => {
        if(!definition) return;
        const { parameters } = definition;
        const next = withStored(parameters, values, parameterStates(parameters, parameterResolver(values, openedWith, todayText())), stored.parameters);
        setValues(next);
        setOptions({ reportType: stored.reportType, printFormatId: stored.printFormatId, isSummary: stored.isSummary });
        // The names follow, unless the value was changed in the meantime.
        void withLookupNames(parameters, next).then((named) => setValues((current) =>
            Object.fromEntries(Object.entries(current).map(([ name, value ]) => [name, value === next[name] ? named[name] : value]))));
    };

    const clearResult = () => {
        setResult(undefined);
        setRunError(undefined);
    };

    const run = (changed?: Partial<RunOptions>) => {
        const chosen = { ...options, ...changed };
        setAllOptions(chosen);
        if(definition && !running) start(definition, values, chosen, opened.target, shown);
    };

    return { definition, loadError, choices, values, setValue, options, setOptions, applyRun, running, result, runError, run, clearResult };
}

const JOB_STARTED: ProcessResult = { instanceId: 0, summary: t("The process runs in the background. You will be notified when it has finished."),
    isError: false, logs: [] };

// Runs the process with these values, showing that it runs and what it gave through the setters.
const start = (definition: ProcessDefinition, values: RecordValues, options: RunOptions, target: ProcessTarget, shown: {
    setRunning: (running: boolean) => void;
    setResult: (result: ProcessResult | undefined) => void;
    setRunError: (error: string | undefined) => void;
}) => {
    shown.setRunning(true);
    shown.setResult(undefined);
    shown.setRunError(undefined);
    const request: ProcessRun = { recordId: target.recordId, tableId: target.tableId, parameters: runParameters(definition.parameters, values),
        ...(definition.isReport && { reportType: options.reportType, printFormatId: options.printFormatId, isSummary: options.isSummary || undefined }) };
    runEnvRequest((authToken) => options.asJob
        ? runProcessJob(authToken, definition.slug, request, options.notificationType ?? "B").then(() => JOB_STARTED)
        : runProcess(authToken, definition.slug, request))
        .then(shown.setResult)
        .catch((error) => {
            const { title, message } = idempiere.restError(error);
            // Refused as already running, the message is only the process's slug.
            shown.setRunError(message === definition.slug ? title : message);
        })
        .finally(() => shown.setRunning(false));
}

const NAMED_LOOKUPS: Set<number> = new Set([DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.search]);

// A value given only by its id gets the name its lookup shows. A name that can't be read leaves
// the id, which still runs.
const withLookupNames = async (parameters: ProcessParameter[], values: RecordValues): Promise<RecordValues> => {
    const named = { ...values };
    await Promise.all(parameters
        .filter((parameter) => NAMED_LOOKUPS.has(parameter.displayType))
        .flatMap((parameter) => [parameter.columnName, toName(parameter.columnName)]
            .map((name) => ({ parameter, name, value: values[name] })))
        .map(async ({ parameter, name, value }) => {
            if(typeof value !== "object" || value === null || value.identifier !== "") return;
            const source = await lookupSource(parameter).catch(() => undefined);
            if(!source) return;
            const choice = await runEnvRequest((authToken) => getLookupChoice(authToken, source, Number(value.id)))
                .catch(() => undefined);
            if(choice) named[name] = { id: value.id, identifier: choice.name };
        }));
    return named;
}

export default useProcess;

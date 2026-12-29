import {createRecord, deleteRecord, deleteRecordByUid, queryModel, readExpanded, updateRecord, type ModelValues} from "./models";
import {lookupId, NO_RECORD, optionalString, type RawObject} from "./raw";
import {getSysConfigValue} from "./sysConfig";
import {canExport, canExportTable} from "./exportAccess";
import type {ProcessDefinition} from "./types";

// A process's runs (AD_PInstance) and their parameters (AD_PInstance_Para). ZK's Saved Parameters are
// runs with a name, which never ran.

// One parameter's value as AD_PInstance_Para keeps it, in the columns for its kind.
export interface StoredParameter {
    name: string;
    text?: string;
    textTo?: string;
    number?: number;
    numberTo?: number;
    // An instant: the start of the day at the server, for a date.
    date?: string;
    dateTo?: string;
    info?: string;
    infoTo?: string;
}

export interface StoredReportOptions {
    reportType?: string;
    printFormatId?: number;
    isSummary: boolean;
}

export interface StoredRun extends StoredReportOptions {
    id: number;
    // Empty for one that ran.
    name?: string;
    created: string;
    parameters: StoredParameter[];
}

const numberOf = (value: unknown) => typeof value === "number" ? value : undefined;

const toStoredRun = (raw: RawObject): StoredRun => ({
    id: raw.id as number,
    name: optionalString(raw.Name),
    created: String(raw.Created ?? ""),
    reportType: optionalString(raw.ReportType),
    printFormatId: lookupId(raw.AD_PrintFormat_ID),
    isSummary: raw.IsSummary === true,
    parameters: (Array.isArray(raw.AD_PInstance_Para) ? raw.AD_PInstance_Para as RawObject[] : []).map((para) => ({
        name: String(para.ParameterName ?? ""),
        text: optionalString(para.P_String), textTo: optionalString(para.P_String_To),
        number: numberOf(para.P_Number), numberTo: numberOf(para.P_Number_To),
        date: optionalString(para.P_Date), dateTo: optionalString(para.P_Date_To),
        info: optionalString(para.Info), infoTo: optionalString(para.Info_To),
    })),
});

export interface RunOwner {
    processId: number;
    clientId: number;
    userId: number;
}

const DEFAULT_LAST_RUNS = 5;

// The user's saved parameters by name, then their last runs, newest first, as `MPInstance.get`: ten
// times as many as are offered, as runs with the same parameters are offered once.
export const getStoredRuns = async (authToken: string, { processId, clientId, userId }: RunOwner): Promise<{ saved: StoredRun[]; ran: StoredRun[]; offered: number }> => {
    const owned = `AD_Process_ID eq ${processId} and AD_User_ID eq ${userId} and AD_Client_ID eq ${clientId} and IsActive eq true`;
    const select = ["Name", "Created", "ReportType", "AD_PrintFormat_ID", "IsSummary"];
    const configured = Number(await getSysConfigValue(authToken, "LASTRUN_RECORD_COUNT").catch(() => undefined) ?? DEFAULT_LAST_RUNS);
    const offered = Number.isFinite(configured) ? Math.max(0, configured) : DEFAULT_LAST_RUNS;
    const [ saved, recent ] = await Promise.all([
        readExpanded(authToken, "ad_pinstance", select, "AD_PInstance_Para", `${owned} and Name neq null`, "Name,AD_PInstance_ID"),
        offered === 0 ? [] : queryModel(authToken, "ad_pinstance", { select: ["Created"], filter: [`${owned} and Name eq null`],
            orderBy: ["Created desc"], top: 10 * offered }).then(({ records }) => records.map(({ id }) => id)),
    ]);
    const ran = recent.length === 0 ? [] : await readExpanded(authToken, "ad_pinstance", select, "AD_PInstance_Para",
        `AD_PInstance_ID in (${recent.join(",")})`, "Created desc,AD_PInstance_ID");
    return { saved: saved.map(toStoredRun), ran: ran.map(toStoredRun), offered };
}

const paraUids = async (authToken: string, runId: number) =>
    (await queryModel(authToken, "ad_pinstance_para", { select: ["ParameterName"], filter: [`AD_PInstance_ID eq ${runId}`], top: 1000 }))
        .records.flatMap(({ uid }) => uid ?? []);

const deleteParameters = async (authToken: string, runId: number) => {
    for(const uid of await paraUids(authToken, runId)) await deleteRecordByUid(authToken, "ad_pinstance_para", uid);
}

// Keeps parameters under a name: over the saved run `id`, or as a new one. The new values are written
// before the old ones go, so a refusal part way loses nothing.
export const saveRun = async (authToken: string, { processId, userId }: RunOwner, name: string, options: StoredReportOptions,
                              parameters: StoredParameter[], id?: number): Promise<void> => {
    const values: ModelValues = { Name: name, ReportType: options.reportType ?? null, IsSummary: options.isSummary,
        AD_PrintFormat_ID: options.printFormatId ?? NO_RECORD };
    let runId = id;
    let old: string[] = [];
    if(runId === undefined) {
        runId = await createRecord(authToken, "ad_pinstance", { ...values, AD_Process_ID: processId, AD_User_ID: userId, Record_ID: 0,
            AD_Language_ID: NO_RECORD });
    } else {
        old = await paraUids(authToken, runId);
        await updateRecord(authToken, "ad_pinstance", runId, values);
    }
    // Its key is the run and SeqNo, so new ones are numbered after the old.
    const first = old.length === 0 ? 0 : await nextSeqNo(authToken, runId);
    for(const [ index, parameter ] of parameters.entries()) {
        await createRecord(authToken, "ad_pinstance_para", { AD_PInstance_ID: runId, SeqNo: first + index, ParameterName: parameter.name,
            P_String: parameter.text ?? null, P_String_To: parameter.textTo ?? null, P_Number: parameter.number ?? null,
            P_Number_To: parameter.numberTo ?? null, P_Date: parameter.date ?? null, P_Date_To: parameter.dateTo ?? null,
            Info: parameter.info ?? null, Info_To: parameter.infoTo ?? null });
    }
    for(const uid of old) await deleteRecordByUid(authToken, "ad_pinstance_para", uid);
}

const nextSeqNo = async (authToken: string, runId: number): Promise<number> => {
    const { records } = await queryModel(authToken, "ad_pinstance_para", { select: ["SeqNo"], filter: [`AD_PInstance_ID eq ${runId}`],
        orderBy: ["SeqNo desc"], top: 1 });
    return Number(records[0]?.values.SeqNo ?? -1) + 1;
}

export const deleteRun = async (authToken: string, id: number): Promise<void> => {
    await deleteParameters(authToken, id);
    await deleteRecord(authToken, "ad_pinstance", id);
}

export interface PrintFormatChoice {
    id: number;
    name: string;
}

// What a process's panel offers besides its parameters.
export interface ProcessChoices {
    // Whether it may, must or can't run in the background, and starts ticked.
    job?: { forced: boolean; byDefault: boolean; notificationType?: string };
    report?: { types: string[]; printFormats?: PrintFormatChoice[] };
}

// The types a report can be given as; REST has no XLSX.
const REPORT_TYPES = ["PDF", "HTML"];
const EXPORT_TYPES = ["XLS", "CSV"];

export const getProcessChoices = async (authToken: string, definition: ProcessDefinition, roleId: number, userId: number): Promise<ProcessChoices> => {
    if(!definition.readable) return {};
    const [ job, report ] = await Promise.all([
        jobChoice(authToken, definition, userId).catch(() => undefined),
        definition.isReport ? reportChoice(authToken, definition, roleId).catch(() => ({ types: REPORT_TYPES })) : undefined,
    ]);
    return { job, report };
}

// Only a process that may run beside itself: the server takes any other's new job for one already running,
// refuses it, and leaves it marked as running, which refuses the next run too.
const jobChoice = async (authToken: string, { executionType, concurrent }: ProcessDefinition, userId: number): Promise<ProcessChoices["job"]> => {
    if(executionType === "F" || !concurrent) return undefined;
    const [ allowed, byDefault, users ] = await Promise.all([
        getSysConfigValue(authToken, "BACKGROUND_JOB_ALLOWED"),
        getSysConfigValue(authToken, "BACKGROUND_JOB_BY_DEFAULT"),
        queryModel(authToken, "ad_user", { select: ["NotificationType"], filter: [`AD_User_ID eq ${userId}`] }),
    ]);
    if(allowed !== "Y") return undefined;
    const notification = users.records[0]?.values.NotificationType;
    const type = typeof notification === "object" ? notification?.id : notification;
    return { forced: executionType === "B", byDefault: byDefault === "Y", notificationType: type === undefined || type === "X" ? undefined : String(type) };
}

const reportChoice = async (authToken: string, definition: ProcessDefinition, roleId: number): Promise<ProcessChoices["report"]> => {
    if(definition.jasper) return { types: [...REPORT_TYPES, ...(await canExport(authToken, roleId) ? EXPORT_TYPES : [])] };
    const [ from, id ] = definition.reportViewId !== undefined ? ["ad_reportview", definition.reportViewId] : ["ad_printformat", definition.printFormatId];
    const keyColumn = from === "ad_reportview" ? "AD_ReportView_ID" : "AD_PrintFormat_ID";
    const tableId = id === undefined ? undefined : lookupId((await queryModel(authToken, from as string,
        { select: ["AD_Table_ID"], filter: [`${keyColumn} eq ${id}`] })).records[0]?.values.AD_Table_ID);
    if(tableId === undefined) return { types: REPORT_TYPES, printFormats: [] };
    const linkedOnly = definition.reportViewId !== undefined
        && await getSysConfigValue(authToken, "ZK_REPORT_ONLY_PRINTFORMAT_LINKEDTO_REPORTVIEW") === "Y";
    const [ exports, formats ] = await Promise.all([
        canExportTable(authToken, roleId, tableId),
        queryModel(authToken, "ad_printformat", { select: ["Name"], orderBy: ["Name"], top: 1000,
            filter: [`AD_Table_ID eq ${tableId}${linkedOnly ? ` and AD_ReportView_ID eq ${definition.reportViewId}` : ""}`] }),
    ]);
    return { types: [...REPORT_TYPES, ...(exports ? EXPORT_TYPES : [])],
        printFormats: formats.records.map((format) => ({ id: format.id, name: String(format.values.Name ?? "") })) };
}

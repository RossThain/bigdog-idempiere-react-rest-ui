import {HttpClient, iRestConfig} from "idempiere-rest-client";
import type {ProcessDefinition, ProcessFile, ProcessLog, ProcessParameter, ProcessResult} from "./types";
import {lookupId, optionalString, type RawObject, toLookup} from "./raw";
import {queryModel} from "./models";

// A process's dictionary and running it:
//   GET  /models/ad_process?$filter=AD_Process_ID eq …   its ShowHelp and AD_Form_ID, which the
//                                                processes endpoints leave out (and a process
//                                                that opens a form, which they leave out whole)
//   GET  /processes?$filter=AD_Process_ID eq …   the slug of a process the role can run
//   GET  /processes/{slug}                       the process and its AD_Process_Para rows
//   POST /processes/{slug}                       runs it; the body holds the parameters by column
//                                                name (`<name>_to` for a range's upper value),
//                                                `record-id` and `table-id` for the record it runs
//                                                on, and `report-type`, `print-format-id` and
//                                                `is-summary` for a report
//   POST /processes/jobs/{slug}                  runs it in the background: the same body, and
//                                                `notification-type` for how the user hears of it
// The parameters come without their FieldLength or IsEncrypted, and without per-role
// customisation (AD_UserDef_Proc_Parameter).

const headers = (authToken: string) => ({ "Accept": "application/json", "Authorization": "Bearer " + authToken });

const processesUrl = () => `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/processes`;

export const getProcessDefinition = async (authToken: string, processId: number): Promise<ProcessDefinition> => {
    // A role that may not read AD_Process still runs what it may: as "Y", with no form, never as a job.
    const model = await HttpClient.get<{ records?: RawObject[] }>(
        `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/ad_process?${modelQuery(processId)}`,
        { headers: headers(authToken) }).then(({ data }) => data.records?.[0]).catch(() => undefined);
    const formId = lookupId(model?.AD_Form_ID);
    const showHelp = String(toLookup(model?.ShowHelp)?.id ?? "Y");
    if(formId !== undefined && model) {
        return { id: processId, slug: "", name: String(model.Name ?? ""), description: optionalString(model.Description),
            help: optionalString(model.Help), isReport: false, showHelp, formId, parameters: [] };
    }
    const query = new URLSearchParams({ "$filter": `AD_Process_ID eq ${processId}`, "$select": "Value" });
    const { data: list } = await HttpClient.get<{ processes?: RawObject[] }>(
        `${processesUrl()}?${query.toString().replaceAll("+", "%20")}`, { headers: headers(authToken) });
    const slug = optionalString(list.processes?.[0]?.slug);
    if(!slug) throw new Error(`No process ${processId}, or no access to it`);
    const { data } = await HttpClient.get<RawObject>(`${processesUrl()}/${slug}`, { headers: headers(authToken) });
    return { ...toProcessDefinition(data), showHelp, readable: model !== undefined,
        executionType: optionalString(toLookup(model?.ExecutionType)?.id),
        concurrent: ["Y", undefined].includes(optionalString(toLookup(model?.AllowMultipleExecution)?.id)), jasper: optionalString(model?.JasperReport) !== undefined,
        reportViewId: lookupId(model?.AD_ReportView_ID), printFormatId: lookupId(model?.AD_PrintFormat_ID) };
}

const modelQuery = (processId: number) => new URLSearchParams({
    "$filter": `AD_Process_ID eq ${processId}`,
    "$select": "Name,Description,Help,ShowHelp,AD_Form_ID,ExecutionType,AllowMultipleExecution,JasperReport,AD_ReportView_ID,AD_PrintFormat_ID",
}).toString().replaceAll("+", "%20");

// Plain conversion, so it can be tested on saved responses.
export const toProcessDefinition = (raw: RawObject): ProcessDefinition => ({
    id: raw.id as number,
    slug: String(raw.slug ?? ""),
    name: String(raw.Name ?? ""),
    description: optionalString(raw.Description),
    help: optionalString(raw.Help),
    isReport: raw.IsReport === true,
    showHelp: "Y",
    parameters: (Array.isArray(raw.parameters) ? raw.parameters as RawObject[] : [])
        .map(toProcessParameter)
        .sort((a, b) => a.seqNo - b.seqNo),
});

// `GridFieldVO.createParameter`: shown, editable, laid out one to a row.
const toProcessParameter = (raw: RawObject): ProcessParameter => ({
    id: raw.id as number,
    columnId: raw.id as number,
    columnName: String(raw.parameterName ?? ""),
    name: String(raw.Name ?? ""),
    description: optionalString(raw.Description),
    help: optionalString(raw.Help),
    displayType: lookupId(raw.AD_Reference_ID) ?? 0,
    referenceValueId: lookupId(raw.AD_Reference_Value_ID),
    validationRuleId: lookupId(raw.AD_Val_Rule_ID),
    seqNo: typeof raw.SeqNo === "number" ? raw.SeqNo : 0,
    seqNoGrid: 0,
    displayed: true,
    displayedGrid: false,
    sameLine: false,
    xPosition: 0,
    columnSpan: 0,
    numLines: 0,
    fieldGroup: toLookup(raw.AD_FieldGroup_ID)?.identifier,
    collapsedByDefault: false,
    advanced: false,
    readOnly: false,
    updateable: true,
    alwaysUpdateable: false,
    mandatory: raw.IsMandatory === true,
    key: false,
    parent: false,
    identifier: false,
    encrypted: false,
    virtual: false,
    displayLogic: String(raw.DisplayLogic ?? ""),
    readOnlyLogic: String(raw.ReadOnlyLogic ?? ""),
    mandatoryLogic: String(raw.MandatoryLogic ?? ""),
    alwaysUpdatableLogic: "",
    defaultValue: String(raw.DefaultValue ?? ""),
    callout: "",
    fieldLength: 0,
    placeholder: optionalString(raw.Placeholder),
    heading: false,
    fieldOnly: false,
    toolbarButton: "N",
    selectionColumn: false,
    seqNoSelection: 0,
    range: raw.IsRange === true,
    defaultValueTo: String(raw.DefaultValue2 ?? ""),
});

// A file parameter's value: its content as base64.
export interface ProcessFileParameter {
    fileName: string;
    fileContent: string;
}

// What to run a process with. Parameter values are as the server reads them: a lookup by its id.
export interface ProcessRun {
    parameters: Record<string, string | number | boolean | null | ProcessFileParameter>;
    // The record a process started from a window runs on.
    recordId?: number;
    tableId?: number;
    // For a report: "PDF", "HTML", "CSV" or "XLS". The server's default is PDF.
    reportType?: string;
    printFormatId?: number;
    isSummary?: boolean;
}

const runBody = (run: ProcessRun): RawObject => {
    const body: RawObject = { ...run.parameters } as RawObject;
    if(run.recordId !== undefined) body["record-id"] = run.recordId;
    if(run.tableId !== undefined) body["table-id"] = run.tableId;
    if(run.reportType !== undefined) body["report-type"] = run.reportType;
    if(run.printFormatId !== undefined) body["print-format-id"] = run.printFormatId;
    if(run.isSummary !== undefined) body["is-summary"] = run.isSummary;
    return body;
}

export const runProcess = async (authToken: string, slug: string, run: ProcessRun): Promise<ProcessResult> => {
    const { data } = await HttpClient.post<RawObject>(`${processesUrl()}/${slug}`, runBody(run), {
        headers: { ...headers(authToken), "Content-Type": "application/json" },
    });
    return toProcessResult(data);
}

// Starts the process in the background. How it ended comes as a notice or an email, by
// `notificationType` ("E", "N" or "B" for both).
export const runProcessJob = async (authToken: string, slug: string, run: ProcessRun, notificationType: string): Promise<void> => {
    await HttpClient.post<RawObject>(`${processesUrl()}/jobs/${slug}`, { ...runBody(run), "notification-type": notificationType }, {
        headers: { ...headers(authToken), "Content-Type": "application/json" },
    });
}

export const toProcessResult = (raw: RawObject): ProcessResult => ({
    instanceId: typeof raw.AD_PInstance_ID === "number" ? raw.AD_PInstance_ID : 0,
    summary: String(raw.summary ?? ""),
    isError: raw.isError === true,
    logs: (Array.isArray(raw.logs) ? raw.logs as RawObject[] : []).map(toProcessLog),
    report: toProcessFile(raw, "reportFile"),
    export: toProcessFile(raw, "exportFile"),
});

const toProcessLog = (raw: RawObject): ProcessLog => ({
    date: optionalString(raw.date),
    number: typeof raw.number === "number" ? raw.number : undefined,
    message: optionalString(raw.msg),
});

// A binary file comes as base64; a JSON export as the JSON itself.
const toProcessFile = (raw: RawObject, property: string): ProcessFile | undefined => {
    const content = raw[property];
    if(content === undefined || content === null) return undefined;
    const name = String(raw[property + "Name"] ?? "");
    return typeof content === "string"
        ? { name, content, base64: true }
        : { name, content: JSON.stringify(content), base64: false };
}

export interface RunningJob {
    // The AD_PInstance.
    id: number;
    processName: string;
    created: string;
}

// The user's processes running in the background, newest first, as ZK's Running Jobs gadget
// lists them (`BackgroundJob.getRunningJobForUser`).
export const getRunningJobs = async (authToken: string, userId: number): Promise<RunningJob[]> => {
    const { records } = await queryModel(authToken, "ad_pinstance", { select: ["AD_Process_ID", "Created"],
        filter: [`AD_User_ID eq ${userId} and IsProcessing eq true and IsRunAsJob eq true`], orderBy: ["Updated desc"] });
    const processIds = [...new Set(records.flatMap((record) => lookupId(record.values.AD_Process_ID) ?? []))];
    const names = processIds.length ? (await queryModel(authToken, "ad_process", { select: ["Name"],
        filter: [`AD_Process_ID in (${processIds.join(",")})`] })).records : [];
    const nameOf = new Map(names.map((process) => [process.id, String(process.values.Name ?? "")]));
    return records.map((record) => ({
        id: record.id,
        processName: nameOf.get(lookupId(record.values.AD_Process_ID) ?? -1) ?? "",
        created: String(record.values.Created ?? ""),
    }));
}

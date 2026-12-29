import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {queryAllModels} from "./models";
import type {RecordValue} from "./types";

// A record's archives (AD_Archive: documents and reports printed before), read through the REST
// plugin's archive endpoints:
//   GET /models/{table}/{id}/archives              the record's archives
//   GET /models/{table}/{id}/archives/{archiveId}  one archive's bytes, only through its own record
export interface ArchiveEntry {
    id: number;
    name: string;
    isReport: boolean;
    created?: string;
    // The record it was archived for; 0 when none, which the content endpoint can't serve.
    recordId: number;
}

const url = (tableName: string, recordId: number) =>
    `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${tableName.toLowerCase()}/${recordId}/archives`;

interface RawArchive { id: number; name?: string; isReport?: boolean; created?: string }

export const getRecordArchives = async (authToken: string, tableName: string, recordId: number): Promise<ArchiveEntry[]> => {
    const { data } = await HttpClient.get<{ archives?: RawArchive[] }>(url(tableName, recordId),
        { headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken } });
    return (data.archives ?? []).map((archive) => ({ id: archive.id, name: archive.name ?? "", isReport: archive.isReport === true,
        created: archive.created, recordId }));
}

const idValue = (value: RecordValue | undefined): number =>
    typeof value === "number" ? value : typeof value === "object" && value !== null && typeof value.id === "number" ? value.id : 0;

// ZK's "All Reports": every report archived for the table, newest first.
export const getTableReports = async (authToken: string, tableId: number): Promise<ArchiveEntry[]> =>
    (await queryAllModels(authToken, "ad_archive", {
        select: ["Name", "Created", "Record_ID"],
        filter: [`AD_Table_ID eq ${tableId} and IsReport eq true`],
        orderBy: ["Created desc"],
    })).map((archive) => ({ id: archive.id, name: String(archive.values.Name ?? ""), isReport: true,
        created: typeof archive.values.Created === "string" ? archive.values.Created : undefined,
        recordId: idValue(archive.values.Record_ID) }));

// The archive's content. iDempiere archives PDFs; the endpoint names them octet-stream.
export const getArchiveContent = async (authToken: string, tableName: string, archive: ArchiveEntry): Promise<Blob> => {
    const { data } = await HttpClient.get<ArrayBuffer>(`${url(tableName, archive.recordId)}/${archive.id}`, {
        headers: { "Accept": "*/*", "Authorization": "Bearer " + authToken },
        responseType: "arraybuffer",
    });
    return new Blob([data], { type: "application/pdf" });
}

import {HttpClient, iRestConfig} from "idempiere-rest-client";

//   GET    /models/{table}/{id}/attachments                  the record's attachment's entries
//   GET    /models/{table}/{id}/attachments/{name}           one entry's bytes
//   POST   /models/{table}/{id}/attachments                  add an entry: name and base64 data
//   DELETE /models/{table}/{id}/attachments/{name}           delete an entry

export interface AttachmentEntry {
    name: string;
    contentType?: string;
}

interface RawAttachments {
    attachments?: { name: string, contentType?: string }[];
}

const base = (tableName: string, recordId: number) =>
    `${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/${tableName.toLowerCase()}/${recordId}/attachments`;

const headers = (authToken: string) => ({ "Accept": "application/json", "Authorization": "Bearer " + authToken });

export const getAttachments = async (authToken: string, tableName: string, recordId: number): Promise<AttachmentEntry[]> => {
    const { data } = await HttpClient.get<RawAttachments>(base(tableName, recordId), { headers: headers(authToken) });
    return (data.attachments ?? []).map((entry) => ({ name: entry.name, contentType: entry.contentType || undefined }));
}

export const getAttachmentEntry = async (authToken: string, tableName: string, recordId: number,
                                         entry: AttachmentEntry): Promise<Blob> => {
    // The endpoint produces only octet-stream: asked for JSON it answers 406.
    const { data } = await HttpClient.get<ArrayBuffer>(`${base(tableName, recordId)}/${encodeURIComponent(entry.name)}`, {
        headers: { "Accept": "*/*", "Authorization": "Bearer " + authToken },
        responseType: "arraybuffer",
    });
    return new Blob([data], entry.contentType ? { type: entry.contentType } : {});
}

// `base64` is the file's content. An entry of the same name is replaced only when `overwrite`.
export const addAttachmentEntry = async (authToken: string, tableName: string, recordId: number,
                                         name: string, base64: string, overwrite = false): Promise<void> => {
    await HttpClient.post(base(tableName, recordId), { name, data: base64, overwrite },
        { headers: { ...headers(authToken), "Content-Type": "application/json" } });
}

export const deleteAttachmentEntry = async (authToken: string, tableName: string, recordId: number, name: string): Promise<void> => {
    await HttpClient.delete(`${base(tableName, recordId)}/${encodeURIComponent(name)}`, { headers: headers(authToken) });
}

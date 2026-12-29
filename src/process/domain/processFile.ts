// A file a process made, as something the browser can show or save. Plain TypeScript, apart from
// `Blob`.

import type {ProcessFile} from "../../rest/types";

const TYPES: Record<string, string> = {
    pdf: "application/pdf",
    html: "text/html",
    csv: "text/csv",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    json: "application/json",
    txt: "text/plain",
};

export const fileType = (name: string): string =>
    TYPES[name.slice(name.lastIndexOf(".") + 1).toLowerCase()] ?? "application/octet-stream";

export const isPdf = (file: ProcessFile) => fileType(file.name) === "application/pdf";

export const isHtml = (file: ProcessFile) => fileType(file.name) === "text/html";

export const toBlob = (file: ProcessFile): Blob => {
    if(!file.base64) return new Blob([file.content], { type: fileType(file.name) });
    const text = atob(file.content);
    const bytes = new Uint8Array(text.length);
    for(let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return new Blob([bytes], { type: fileType(file.name) });
}

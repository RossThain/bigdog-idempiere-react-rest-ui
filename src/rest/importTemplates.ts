import {queryAllModels} from "./models";
import {lookupId} from "./raw";
import {runProcess} from "./process";
import type {ProcessResult, RecordValue} from "./types";
import {includedRoles} from "./userQueries";

// ZK's import modes (AD_Reference "Import Mode").
export type ImportMode = "I" | "U" | "M";

// A CSV import template (AD_ImportTemplate) of a tab, with the modes the role may run it in.
export interface ImportTemplate {
    id: number;
    name: string;
    // "CSV", "XLS" or "XLSX": the kind of file it reads.
    fileType: string;
    // Java's name for the file's character set, and how the file separates and quotes its values.
    // The log of an import is written the same way.
    characterSet: string;
    separator: string;
    quote: string;
    modes: ImportMode[];
}

const listValue = (value: RecordValue | undefined): string =>
    String((typeof value === "object" && value !== null ? value.id : value) ?? "");

// The templates a role may import into a tab with, by name (`MImportTemplate.getTemplates`): System's
// and the login client's, with access for the role or one it includes, in some mode.
export const getImportTemplates = async (authToken: string, tabId: number, clientId: number, roleId: number): Promise<ImportTemplate[]> => {
    const templates = (await queryAllModels(authToken, "ad_importtemplate", {
        select: ["Name", "AD_Client_ID", "ImportTemplateType", "CharacterSet", "SeparatorChar", "QuoteChar"],
        filter: [`AD_Tab_ID eq ${tabId}`],
        orderBy: ["Name"],
    })).filter((template) => [0, clientId].includes(lookupId(template.values.AD_Client_ID) ?? 0));
    if(templates.length === 0) return [];
    const included = await includedRoles(authToken, roleId);
    const access = await queryAllModels(authToken, "ad_importtemplateaccess", {
        select: ["AD_ImportTemplate_ID", "IsAllowInsert", "IsAllowUpdate", "IsAllowMerge"],
        filter: [`AD_ImportTemplate_ID in (${templates.map((template) => template.id).join(",")}) and AD_Role_ID in (${[roleId, ...included].join(",")})`],
        orderBy: ["AD_ImportTemplate_ID"],
    });
    return templates.map(({ id, values }): ImportTemplate => {
        const rows = access.filter((row) => lookupId(row.values.AD_ImportTemplate_ID) === id);
        const allows = (column: string) => rows.some((row) => row.values[column] === true);
        return {
            id,
            name: String(values.Name ?? ""),
            fileType: listValue(values.ImportTemplateType),
            characterSet: listValue(values.CharacterSet),
            separator: listValue(values.SeparatorChar) || ",",
            quote: listValue(values.QuoteChar) || '"',
            modes: [...allows("IsAllowInsert") ? ["I" as const] : [], ...allows("IsAllowUpdate") ? ["U" as const] : [],
                ...allows("IsAllowMerge") ? ["M" as const] : []],
        };
    }).filter((template) => template.modes.length > 0);
}

// Imports a file with a template: iDempiere's Import CSV Process, which runs the importer ZK's
// dialog runs. Its export file is the importer's log. `content` is the file as base64.
export const importWithTemplate = (authToken: string, templateId: number, mode: ImportMode, fileName: string,
                                   content: string): Promise<ProcessResult> =>
    runProcess(authToken, "importcsvprocess", { parameters: {
        AD_ImportTemplate_ID: templateId, ImportMode: mode, FileName: { fileName, fileContent: content },
    } });

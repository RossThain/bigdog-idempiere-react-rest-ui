import runEnvRequest from "../../env/runEnvRequest";
import {importWithTemplate, type ImportMode, type ImportTemplate} from "../../rest/importTemplates";
import {queryModel} from "../../rest/models";
import {readImportLog, type ImportLog} from "./importLog";
import readBase64 from "../../windowKit/domain/readBase64";

export interface ImportResult {
    log: ImportLog;
    // The importer's log, as ZK downloads it.
    file: { name: string; content: Blob };
}

// What the importer writes for a saved row, in the user's language.
const doneWords = async (): Promise<string[]> => {
    const page = await runEnvRequest((authToken) => queryModel(authToken, "ad_message",
        { select: ["MsgText"], filter: ["Value in ('Inserted','Updated')"] })).catch(() => undefined);
    return ["Inserted", "Updated", ...(page?.records ?? []).map((record) => String(record.values.MsgText ?? "")).filter(Boolean)];
}

// The template's character set, which the log is written in; the browser knows most of Java's names.
const decoder = (characterSet: string) => {
    try {
        return new TextDecoder(characterSet);
    } catch {
        return new TextDecoder();
    }
}

// Imports a file into the template's tab, as ZK's CSV Import.
const importFile = async (template: ImportTemplate, mode: ImportMode, file: File): Promise<ImportResult> => {
    const content = await readBase64(file);
    const [ result, words ] = await Promise.all([
        runEnvRequest((authToken) => importWithTemplate(authToken, template.id, mode, file.name, content)),
        doneWords(),
    ]);
    // The importer's own errors come with the name of their Java class in front.
    if(result.isError || !result.export) throw new Error(result.summary.replace(/^(?:[\w.$]+Exception: )+/, "") || "The import gave no log");
    const bytes = Uint8Array.from(atob(result.export.content), (char) => char.charCodeAt(0));
    return {
        log: readImportLog(decoder(template.characterSet).decode(bytes), template.separator, template.quote, words),
        file: { name: result.export.name, content: new Blob([bytes], { type: "text/csv" }) },
    };
}

export default importFile;

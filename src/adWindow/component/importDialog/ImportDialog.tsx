import './importDialog.css'
import {useEffect, useId, useRef, useState, type KeyboardEvent} from "react";
import idempiere from "idempiere-rest-client";
import IButton from "../../../components/button/IButton";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ISelector from "../../../components/selector/ISelector";
import type {ImportMode, ImportTemplate} from "../../../rest/importTemplates";
import importFile, {type ImportResult} from "../../domain/importFile";
import saveFile from "../../../windowKit/domain/saveFile";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "importDialog" as const;

const MODE_NAMES: Record<ImportMode, string> = { I: "Insert", U: "Update", M: "Merge" };

export interface ImportDialogProps {
    tabName: string;
    // The tab's templates the role may use; at least one.
    templates: ImportTemplate[];
    // Some rows went in: the tab is to be read again.
    onImported: () => void;
    onClose: () => void;
}

// ZK's CSV Import (CSVImportAction): a template, a mode it allows the role, and the file. ZK then
// only downloads the importer's log, which is easily taken for success when rows were left out, so
// this shows what became of them first, with the log to save.
const DefaultImportDialog = ({ tabName, templates, onImported, onClose }: ImportDialogProps) => {
    const only = (template: ImportTemplate) => template.modes.length === 1 ? 0 : -1;
    const [ templateIndex, setTemplateIndex ] = useState(0);
    const [ modeIndex, setModeIndex ] = useState(() => only(templates[0]));
    const [ file, setFile ] = useState<File>();
    const [ importing, setImporting ] = useState(false);
    const [ error, setError ] = useState<string>();
    const [ result, setResult ] = useState<ImportResult>();
    const templateInput = useId();
    const modeInput = useId();
    const fileInput = useRef<HTMLInputElement>(null);
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => dialog.current?.focus(), []);

    const template = templates[templateIndex];
    const mode = template.modes[modeIndex];

    const run = () => {
        if(!file || !mode) return;
        setImporting(true);
        setError(undefined);
        // OK is disabled while it runs, which would drop the focus and Escape with it.
        dialog.current?.focus();
        importFile(template, mode, file)
            .then((imported) => {
                setResult(imported);
                if(imported.log.importedCount > 0) onImported();
            })
            .catch((e: unknown) => setError(idempiere.restError(e).message))
            .finally(() => setImporting(false));
    };
    // The import can't be stopped once sent, so the dialog waits for its result.
    const close = () => { if(!importing) onClose(); };
    // The window's shortcuts don't act behind the dialog.
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key === "Escape" && !event.defaultPrevented) close();
    };

    const heading = `Import File Loader: ${tabName}`;
    return (
        <IOverlay>
            <IDialog ref={dialog} tabIndex={-1} role="dialog" aria-label={heading} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading>{heading}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    {!result && <div className={KEY + "-fields"}>
                        <label htmlFor={templateInput}>{t("Import Template:")}</label>
                        <ISelector id={templateInput} options={templates} selectedIndex={templateIndex} disabled={importing}
                                   optionToString={(option) => (option as ImportTemplate).name}
                                   onSelect={(option, index) => {
                                       setTemplateIndex(index);
                                       setModeIndex(only(option as ImportTemplate));
                                       setFile(undefined);
                                   }} />
                        <label htmlFor={modeInput}>{t("Import Mode:")}</label>
                        <ISelector id={modeInput} options={template.modes} selectedIndex={modeIndex} disabled={importing}
                                   optionToString={(option) => t(MODE_NAMES[option as ImportMode])}
                                   onSelect={(_, index) => setModeIndex(index)} />
                        <IButton buttonType={IButton.type.Muted} title={t("Select the file to load matching the Import Format")}
                                 disabled={importing} onClick={() => fileInput.current?.click()}>
                            {file?.name ?? t("<Select File to Load>")}
                        </IButton>
                        <input ref={fileInput} type="file" className={KEY + "-file"}
                               accept={template.fileType === "CSV" ? ".csv,.txt" : ".xls,.xlsx"}
                               onChange={(event) => {
                                   const [ chosen ] = Array.from(event.target.files ?? []);
                                   event.target.value = "";
                                   if(chosen) setFile(chosen);
                               }} />
                    </div>}
                    {importing && <div role="status">{t("Importing…")}</div>}
                    {result && <>
                        <div role="status">
                            {result.log.refused ? t("Nothing was imported: the file has errors.")
                                : t("{0} of {1} rows imported.", result.log.importedCount, result.log.rowCount)}
                        </div>
                        {result.log.problems.length > 0 && <ul className={KEY + "-problems"}>
                            {result.log.problems.map(({ line, message }) => <li key={line}>{t("Row")} {line}: {message}</li>)}
                        </ul>}
                    </>}
                    {error && <IErrorMessage>{error}</IErrorMessage>}
                </IDialogContent>
                <IDialogFooter>
                    {result
                        ? <IConfirmPanel cancelLabel={t("Close")} onCancel={onClose} initialFocus="cancel">
                            <IDialogButton onClick={() => saveFile(result.file.name, result.file.content)}>{t("Save log file")}</IDialogButton>
                        </IConfirmPanel>
                        : <IConfirmPanel okDisabled={importing || !file || !mode} onOk={run} onCancel={close} />}
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const ImportDialog = (props: ImportDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultImportDialog}
        props={props}
    />
}

ImportDialog.key = KEY;
ImportDialog.Default = DefaultImportDialog;

export default ImportDialog;

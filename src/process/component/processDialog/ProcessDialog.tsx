import './processDialog.css'
import {useEffect, useState} from "react";
import ILoadingDialog from "../../../components/dialog/ILoadingDialog";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IDialogMaximizeButton from "../../../components/dialog/IDialogMaximizeButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import type {OpenerRecord} from "../../../registry/openers";
import type {ProcessResult} from "../../../rest/types";
import useEnv from "../../../env/useEnv";
import {contextString, CTX, type Context} from "../../../env/context";
import {toLocale} from "../../../windowKit/domain/fieldValue";
import useProcess from "../../domain/useProcess";
import ProcessPanel from "../processPanel/ProcessPanel";
import {t} from "../../../registry/translate";

const KEY = "processDialog" as const;

export interface ProcessDialogProps {
    processId: number;
    // The button's name, the title until the process is read.
    name: string;
    isSOTrx: boolean;
    record: OpenerRecord;
    // The run ended, with what it gave or why it couldn't run.
    onDone: (result: ProcessResult | undefined, error?: string) => void;
    onCancel: () => void;
    // The process is a report or opens a form, which this dialog doesn't show: open it as a page.
    onOpenAsPage: () => void;
}

// ZK's ProcessModalDialog, as a window's button opens a process for its record: a title bar with the
// process's name, and the panel its page shows too. While it runs only a loading box shows, and it closes
// once the run ends, the window showing what it gave, as ZK's.
const DefaultProcessDialog = ({ processId, name, isSOTrx, record, onDone, onCancel, onOpenAsPage }: ProcessDialogProps) => {
    const loginContext = useEnv((state) => state.context);
    const [ context ] = useState<Context>(() => ({ ...loginContext, IsSOTrx: isSOTrx ? "Y" : "N", ...record.context }));
    const model = useProcess(processId, context, { recordId: record.id, tableId: record.tableId, windowId: record.windowId });
    const [ maximized, setMaximized ] = useState(false);
    const { definition, result, runError, loadError } = model;

    const asPage = definition !== undefined && (definition.isReport || definition.formId !== undefined);
    useEffect(() => { if(asPage) onOpenAsPage(); }, [asPage, onOpenAsPage]);
    useEffect(() => {
        if(result || runError) onDone(result, runError);
    }, [result, runError, onDone]);

    // Until the dialog closes too, so the parameters don't show again for a moment.
    if(model.running || result || runError) return <ILoadingDialog>{t("Processing ... Please wait ...")}</ILoadingDialog>;
    const title = definition?.name ?? name;
    return (
        <IOverlay>
            <IDialog fillsPhone maximized={maximized} role="dialog" aria-label={title} className="processDialog">
                <IDialogHeading tools={<>
                    <IDialogMaximizeButton maximized={maximized} onMaximizedChange={setMaximized} />
                    <IDialogHeadingButton title={t("Close")} onClick={onCancel}><IIcon glyph={GLYPH.times} /></IDialogHeadingButton>
                </>}>{title}</IDialogHeading>
                {loadError ? <IErrorMessage className="processDialog-message">{loadError}</IErrorMessage>
                    : !definition || asPage ? <WindowLoading />
                    : <ProcessPanel model={model} definition={definition} context={context} windowId={record.windowId}
                                    locale={toLocale(contextString(loginContext, CTX.language))} onClose={onCancel} />}
            </IDialog>
        </IOverlay>
    );
}

const ProcessDialog = (props: ProcessDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessDialog}
        props={props}
    />
}

ProcessDialog.key = KEY;
ProcessDialog.Default = DefaultProcessDialog;

export default ProcessDialog;

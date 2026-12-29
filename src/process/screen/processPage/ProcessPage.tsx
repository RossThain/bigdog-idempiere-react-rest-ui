import './processPage.css'
import {createElement, useState} from "react";
import {useTabHelp} from "../../../registry/help";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {useCloseTab, useOpener, type OpenerProps} from "../../../registry/openers";
import {MENU_ACTION} from "../../../rest/types";
import IButton from "../../../components/button/IButton";
import ILoadingDialog from "../../../components/dialog/ILoadingDialog";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IPanelButtons from "../../../components/panel/IPanelButtons";
import useEnv from "../../../env/useEnv";
import {contextString, CTX, type Context} from "../../../env/context";
import {toLocale} from "../../../windowKit/domain/fieldValue";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import useProcess from "../../domain/useProcess";
import ProcessPanel from "../../component/processPanel/ProcessPanel";
import ProcessResult from "../../component/processResult/ProcessResult";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import runEnvRequest from "../../../env/runEnvRequest";
import {getReportViewFormatId} from "../../../rest/printFormats";
import ReportCustomizeDialog from "../../component/reportCustomizeDialog/ReportCustomizeDialog";
import ReportView from "../../component/reportView/ReportView";
import {t} from "../../../registry/translate";

const KEY = "processPage" as const;

// What a process or report menu entry opens, or a window's button with its record: what every
// opener gets.
export interface ProcessPageProps extends OpenerProps {}

// A process or report in a tab, as ZK's ProcessDialog: its panel fills the page. While it runs, a loading box covers the page. What the run gave, and the report it made, then take
// the parameters' place, with Parameter to go back to them.
const DefaultProcessPage = ({ entry, record, onClose, autoStart }: ProcessPageProps) => {
    const loginContext = useEnv((state) => state.context);
    // The process opens with the sales or purchase side of its menu entry, as ZK sets IsSOTrx,
    // and a window's values when its button opened it.
    const [ context ] = useState<Context>(() => ({ ...loginContext, IsSOTrx: entry.isSOTrx ? "Y" : "N", ...record?.context }));
    const model = useProcess(entry.targetId, context, record && { recordId: record.id, tableId: record.tableId, windowId: record.windowId }, autoStart);
    // A process that opens a form shows the form, through the opener a form menu entry has.
    const formOpener = useOpener(MENU_ACTION.form);
    const closeTab = useCloseTab();
    const locale = toLocale(contextString(loginContext, CTX.language));

    const [ customizing, setCustomizing ] = useState<number>();
    const { definition } = model;
    // Opened over a window, the help stays the window's.
    useTabHelp("process", onClose ? undefined : definition);
    const close = onClose && <IButton buttonType={IButton.type.Muted} onClick={onClose}>{t("Close")}</IButton>;
    if(model.loadError) return <div className="processPage processPage-content">
        <IErrorMessage>{model.loadError}</IErrorMessage>
        {close && <IPanelButtons>{close}</IPanelButtons>}
    </div>;
    if(!definition) return <div className="processPage processPage-content"><WindowLoading /></div>;
    if(definition.formId !== undefined) {
        if(formOpener) {
            return createElement(formOpener, { entry: { id: entry.id, name: definition.name, description: definition.description,
                action: MENU_ACTION.form, targetId: definition.formId, isSOTrx: entry.isSOTrx, children: [] }, record, onClose });
        }
        return <div className="processPage processPage-content">
            <IErrorMessage>{t("{0} opens a form, and this app has none registered for forms.", definition.name)}</IErrorMessage>
            {close && <IPanelButtons>{close}</IPanelButtons>}
        </div>;
    }

    // A run that gave nothing back says why, as one that failed.
    const result = model.result ?? (model.runError ? { instanceId: 0, summary: model.runError, isError: true, logs: [] } : undefined);
    const finished = !model.running && result !== undefined;
    // The print format the report came by.
    const formatId = model.options.printFormatId ?? definition.printFormatId;
    const customize = () => {
        if(formatId !== undefined) setCustomizing(formatId);
        else if(definition.reportViewId !== undefined) {
            const { reportViewId } = definition;
            runEnvRequest((authToken) => getReportViewFormatId(authToken, reportViewId)).then(setCustomizing).catch(() => undefined);
        }
    };

    return (
        <div className="processPage">
            <div className="processPage-body" inert={model.running}>
                <ProcessPanel model={model} definition={definition} context={context} windowId={record?.windowId} locale={locale}
                              resultButtons={(result?.report ?? result?.export) && definition.isReport && !definition.jasper && (formatId ?? definition.reportViewId) !== undefined &&
                                  <IButton buttonType={IButton.type.Muted} onClick={customize}><IIcon glyph={GLYPH.customize} /> {t("Customize Report")}</IButton>}
                              onClose={onClose ?? closeTab} result={finished ? <>
                                  <ProcessResult result={result} locale={locale} />
                                  {result.report && <ReportView file={result.report} />}
                                  {result.export && <ReportView file={result.export} />}
                              </> : undefined} />
            </div>
            {customizing !== undefined &&
                <ReportCustomizeDialog printFormatId={customizing} onClose={() => setCustomizing(undefined)} onSaved={() => {
                    setCustomizing(undefined);
                    // By its id: the server reads that one anew, and one it finds itself from its cache.
                    model.run({ printFormatId: customizing });
                }} />}
            {model.running && <ILoadingDialog inPlace>{t("Processing ... Please wait ...")}</ILoadingDialog>}
        </div>
    )
}

const ProcessPage = (props: ProcessPageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessPage}
        props={props}
    />
}

ProcessPage.key = KEY;
ProcessPage.Default = DefaultProcessPage;

export default ProcessPage;

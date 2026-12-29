import './recordInfoDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import idempiere from "idempiere-rest-client";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IDialogMaximizeButton from "../../../components/dialog/IDialogMaximizeButton";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IButton from "../../../components/button/IButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import INotification from "../../../components/notification/INotification";
import ITab from "../../../components/tab/ITab";
import ITabBox from "../../../components/tab/ITabBox";
import ITabList from "../../../components/tab/ITabList";
import ITabPanel from "../../../components/tab/ITabPanel";
import runEnvRequest from "../../../env/runEnvRequest";
import {getRecordAudit, getRecordInfoTab, getTableName, saveRecordInfoTab, type RecordAudit, type RecordInfoTab} from "../../../rest/recordInfo";
import InfoGrid from "../../../windowKit/component/infoGrid/InfoGrid";
import {permalink} from "../../../windowKit/domain/permalink";
import {CHANGE_LOG_COLUMNS, changeLogRows, loadChangeLog, recordInfoText, recordSelect, toTimeline, type ChangeLog, type RecordInfoSubject,
    type TimelineNames} from "../../domain/recordInfo";
import {listValues} from "../../../windowKit/domain/listValues";
import ActivityCard from "../activityCard/ActivityCard";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "recordInfoDialog" as const;

// AD_Reference_ID of _Document Action and _Document Status, the same in every iDempiere.
const DOC_ACTION_REFERENCE = 135;
const DOC_STATUS_REFERENCE = 131;
// How long "Copied" shows, as ZK's.
const COPIED_LIFETIME = 1000;

export interface RecordInfoDialogProps {
    subject: RecordInfoSubject;
    // The record's place, "[ 1/3 ]", after the title.
    status: string;
    // Whether the role may see what was changed: its Preference Level is Client.
    showChanges: boolean;
    userId: number;
    isSOTrx: boolean;
    // The names the timeline uses.
    names: Pick<TimelineNames, "fields" | "windowName" | "recordName">;
    locale?: string;
    onClose: () => void;
}

// ZK's Record Info (WRecordInfo): who made the record and changed it last, what it is in the database,
// and, for a role that may see them, its changes as a table and as a timeline.
const DefaultRecordInfoDialog = ({ subject: opened, status, showChanges, userId, isSOTrx, names: openedNames, locale, onClose }: RecordInfoDialogProps) => {
    // What it was opened for doesn't change behind it.
    const [ { subject, names } ] = useState({ subject: opened, names: openedNames });
    const [ audit, setAudit ] = useState<RecordAudit>();
    const [ tableName, setTableName ] = useState("");
    const [ log, setLog ] = useState<ChangeLog>();
    const [ lists, setLists ] = useState<Pick<TimelineNames, "docActions" | "docStatuses">>({ docActions: [], docStatuses: [] });
    const [ error, setError ] = useState<string>();
    const [ tab, setTab ] = useState<RecordInfoTab>();
    const [ row, setRow ] = useState(-1);
    const [ maximized, setMaximized ] = useState(false);
    const [ copied, setCopied ] = useState<{ text: string; failed?: boolean }>();
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => dialog.current?.focus(), []);
    useEffect(() => {
        let cancelled = false;
        const { tab: { tableId, tableName }, recordId, uid } = subject;
        const failed = (e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); };
        const key = recordId ?? uid;
        if(key !== undefined) runEnvRequest((authToken) => getRecordAudit(authToken, tableName, key))
            .then((read) => { if(!cancelled) setAudit(read); }).catch(failed);
        runEnvRequest((authToken) => getTableName(authToken, tableId)).then((name) => { if(!cancelled) setTableName(name); }, () => undefined);
        if(showChanges) {
            Promise.all([loadChangeLog(tableId, recordId, uid), listValues(DOC_ACTION_REFERENCE), listValues(DOC_STATUS_REFERENCE)])
                .then(([ read, docActions, docStatuses ]) => {
                    if(cancelled) return;
                    setLists({ docActions, docStatuses });
                    setLog(read);
                }).catch(failed);
            runEnvRequest((authToken) => getRecordInfoTab(authToken, userId)).catch((): RecordInfoTab => "C")
                .then((last) => { if(!cancelled) setTab((chosen) => chosen ?? last); });
        }
        return () => { cancelled = true; };
    }, [subject, showChanges, userId]);
    useEffect(() => {
        if(!copied) return;
        const timer = setTimeout(() => setCopied(undefined), copied.failed ? 3 * COPIED_LIFETIME : COPIED_LIFETIME);
        return () => clearTimeout(timer);
    }, [copied]);

    const show = (chosen: RecordInfoTab) => {
        setTab(chosen);
        // Which tab opens next time isn't worth an error.
        runEnvRequest((authToken) => saveRecordInfoTab(authToken, userId, chosen)).catch(() => undefined);
    };
    const copy = async (text: string) => {
        try {
            // Browsers give a page the clipboard only over https, or on this computer.
            await navigator.clipboard.writeText(text);
            setCopied({ text: t("Copied") });
        } catch {
            setCopied({ text: t("The browser didn't allow copying. It needs https."), failed: true });
        }
    };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
    };
    const { recordId } = subject;
    const uid = audit?.uid ?? subject.uid;
    const heading = `Record Info ${status}${tableName && ` - ${tableName}`}`;
    return (
        <IOverlay>
            <IDialog fillsPhone maximized={maximized} ref={dialog} tabIndex={-1} role="dialog" aria-label={heading} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading tools={<>
                    <IDialogMaximizeButton maximized={maximized} onMaximizedChange={setMaximized} />
                    <IDialogHeadingButton title={t("Close")} onClick={onClose}>
                        <IIcon glyph={GLYPH.times} />
                    </IDialogHeadingButton>
                </>}>{heading}</IDialogHeading>
                <div className={KEY + "-body"}>
                    {audit && <pre className={KEY + "-text"}>{recordInfoText(subject, audit, locale)}</pre>}
                    {!audit && !error && <div role="status">{t("Loading…")}</div>}
                    {error && <IErrorMessage>{error}</IErrorMessage>}
                    {showChanges && tab && <ITabBox>
                        <ITabList>
                            <ITab selected={tab === "C"} onTabSelect={() => show("C")}>{t("Change Log")}</ITab>
                            <ITab selected={tab === "T"} onTabSelect={() => show("T")}>{t("Time Line")}</ITab>
                        </ITabList>
                        <ITabPanel hidden={tab !== "C"}>
                            <InfoGrid columns={CHANGE_LOG_COLUMNS} records={log && changeLogRows(log, isSOTrx, locale)} row={row}
                                      loading={!log && !error} onRowSelect={setRow} />
                        </ITabPanel>
                        <ITabPanel hidden={tab !== "T"} className={KEY + "-timeline"}>
                            {log && audit && toTimeline(log, audit, { ...names, ...lists }, locale)
                                .map((activity, index) => <ActivityCard key={index} activity={activity} locale={locale} />)}
                        </ITabPanel>
                    </ITabBox>}
                </div>
                <IDialogFooter>
                    <IConfirmPanel onOk={onClose}>
                        {recordId !== undefined &&
                            <IButton buttonType={IButton.type.Link} title={t("Click to copy a permanent link to this record")}
                                     onClick={() => copy(permalink(window.location.origin + window.location.pathname, subject.tab.tableName, recordId))}>
                                {t("Permalink")}
                            </IButton>}
                        <IButton buttonType={IButton.type.Link} title={t("Click to copy a SELECT SQL query pointing to this record")}
                                 disabled={recordId === undefined && !uid} onClick={() => copy(recordSelect(subject, uid))}>
                            {t("Copy SELECT")}
                        </IButton>
                    </IConfirmPanel>
                </IDialogFooter>
                {copied &&
                    <INotification className={KEY + "-copied"} notificationType={copied.failed ? INotification.type.Error : INotification.type.Info}>
                        {copied.text}
                    </INotification>}
            </IDialog>
        </IOverlay>
    );
}

const RecordInfoDialog = (props: RecordInfoDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordInfoDialog}
        props={props}
    />
}

RecordInfoDialog.key = KEY;
RecordInfoDialog.Default = DefaultRecordInfoDialog;

export default RecordInfoDialog;

import './fieldChangeLogDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import idempiere from "idempiere-rest-client";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IDialog from "../../../components/dialog/IDialog";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IDialogMaximizeButton from "../../../components/dialog/IDialogMaximizeButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IOverlay from "../../../components/overlay/IOverlay";
import runEnvRequest from "../../../env/runEnvRequest";
import {getTableName} from "../../../rest/recordInfo";
import type {FieldDefinition, RecordValue, TabDefinition} from "../../../rest/types";
import InfoGrid from "../../../windowKit/component/infoGrid/InfoGrid";
import {contextText} from "../../../windowKit/domain/fieldValue";
import {changeLogRows, FIELD_CHANGE_LOG_COLUMNS, loadChangeLog, type ChangeLog} from "../../domain/recordInfo";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "fieldChangeLogDialog" as const;

export interface FieldChangeLogDialogProps {
    tab: Pick<TabDefinition, "tableId" | "tableName">;
    field: FieldDefinition;
    value: RecordValue;
    // Neither for a record not saved yet.
    recordId?: number;
    uid?: string;
    // Whether the role may see what was changed: its Preference Level is Client.
    showChanges: boolean;
    locale?: string;
    onClose: () => void;
}

// ZK's Change Log of one field (WFieldRecordInfo): its column and value, and the changes to it, the latest first.
const DefaultFieldChangeLogDialog = ({ tab: { tableId, tableName }, field, value, recordId, uid, showChanges, locale, onClose }: FieldChangeLogDialogProps) => {
    const [ name, setName ] = useState("");
    const [ log, setLog ] = useState<ChangeLog>();
    const [ error, setError ] = useState<string>();
    const [ row, setRow ] = useState(-1);
    const [ maximized, setMaximized ] = useState(false);
    const dialog = useRef<HTMLDivElement>(null);
    const showsLog = showChanges && (recordId !== undefined || uid !== undefined);
    useEffect(() => dialog.current?.focus(), []);
    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => getTableName(authToken, tableId)).then((read) => { if(!cancelled) setName(read); }, () => undefined);
        if(showsLog) loadChangeLog(tableId, recordId, uid, field.columnId)
            .then((read) => { if(!cancelled) setLog(read); })
            .catch((e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); });
        return () => { cancelled = true; };
    }, [tableId, field.columnId, recordId, uid, showsLog]);
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
    };
    const heading = `${field.name}${name && ` - ${name}`}`;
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
                    <div className={KEY + "-column"}>{`${tableName}.${field.columnName}='${contextText(value)}'`}</div>
                    {error && <IErrorMessage>{error}</IErrorMessage>}
                    {showsLog &&
                        <InfoGrid columns={FIELD_CHANGE_LOG_COLUMNS} records={log && changeLogRows(log, true, locale)} row={row}
                                  loading={!log && !error} onRowSelect={setRow} />}
                </div>
                <IDialogFooter>
                    <IConfirmPanel onOk={onClose} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const FieldChangeLogDialog = (props: FieldChangeLogDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFieldChangeLogDialog}
        props={props}
    />
}

FieldChangeLogDialog.key = KEY;
FieldChangeLogDialog.Default = DefaultFieldChangeLogDialog;

export default FieldChangeLogDialog;

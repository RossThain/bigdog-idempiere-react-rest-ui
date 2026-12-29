import './recordAccessDialog.css'
import {useEffect, useId, useRef, useState, type KeyboardEvent} from "react";
import idempiere from "idempiere-rest-client";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ISelector from "../../../components/selector/ISelector";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import runEnvRequest from "../../../env/runEnvRequest";
import {deleteRecordAccess, getClientRoles, getRecordAccess, saveRecordAccess, type RecordAccessRule} from "../../../rest/recordAccess";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "recordAccessDialog" as const;

export interface RecordAccessDialogProps {
    clientId: number;
    tableId: number;
    recordId: number;
    onClose: () => void;
}

interface Role {
    id: number;
    name: string;
}

const NEW_RULE: RecordAccessRule = { active: true, exclude: true, readOnly: false, dependentEntities: false };

const FLAGS = [["active", "Active"], ["exclude", "Exclude"], ["readOnly", "Read Only"], ["dependentEntities", "Dependent Entities"]] as const;

// ZK's Record Access Dialog (WRecordAccessDialog): which roles this one record is kept from, or kept
// for, one rule at a time. OK saves the rule shown, Delete deletes it; both close.
const DefaultRecordAccessDialog = ({ clientId, tableId, recordId, onClose }: RecordAccessDialogProps) => {
    const [ rules, setRules ] = useState<RecordAccessRule[]>();
    const [ roles, setRoles ] = useState<Role[]>([]);
    // The rule shown: its place, after the last for a new one.
    const [ index, setIndex ] = useState(0);
    const [ rule, setRule ] = useState(NEW_RULE);
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    const roleInput = useId();
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => dialog.current?.focus(), []);
    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => Promise.all([getRecordAccess(authToken, clientId, tableId, recordId), getClientRoles(authToken, clientId)]))
            .then(([ found, all ]) => {
                if(cancelled) return;
                setRules(found);
                setRoles(all);
                setRule(found[0] ?? NEW_RULE);
            })
            .catch((e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); });
        return () => { cancelled = true; };
    }, [clientId, tableId, recordId]);

    const count = rules?.length ?? 0;
    const isNew = index >= count;
    const show = (place: number) => {
        setIndex(place);
        setRule(rules?.[place] ?? NEW_RULE);
        setError(undefined);
    };
    const run = (action: (authToken: string) => Promise<void>) => {
        setBusy(true);
        setError(undefined);
        runEnvRequest(action).then(onClose).catch((e: unknown) => {
            setBusy(false);
            setError(idempiere.restError(e).message);
        });
    };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key === "Escape" && !event.defaultPrevented && !busy) onClose();
    };
    return (
        <IOverlay>
            <IDialog ref={dialog} tabIndex={-1} role="dialog" aria-label={t("Record Access Dialog")} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading>{t("Record Access Dialog")}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    <div className={KEY + "-row"}>
                        <IToolbarButton title={t("Previous")} disabled={busy || index <= 0} onClick={() => show(index - 1)}><IIcon glyph={GLYPH.arrowLeft} /></IToolbarButton>
                        <IToolbarButton className={KEY + "-end"} title={t("Next")} disabled={busy || index >= count - 1} onClick={() => show(index + 1)}>
                            <IIcon glyph={GLYPH.arrowRight} />
                        </IToolbarButton>
                    </div>
                    <div className={KEY + "-row"}>
                        <label htmlFor={roleInput}>{t("Role")}</label>
                        <ISelector id={roleInput} options={roles} disabled={!rules || busy || !isNew}
                                   selectedIndex={roles.findIndex((role) => role.id === rule.roleId)}
                                   optionToString={(role) => (role as Role).name}
                                   onSelect={(role) => setRule({ ...rule, roleId: (role as Role).id })} />
                    </div>
                    {FLAGS.map(([ name, label ]) =>
                        <label key={name} className={KEY + "-flag"}>
                            <ICheckBox isChecked={rule[name]} disabled={!rules || busy}
                                       onCheckChanged={(checked) => setRule({ ...rule, [name]: checked })} />
                            {label}
                        </label>)}
                    <div className={KEY + "-row"}>
                        <IToolbarButton title={t("New")} disabled={!rules || busy} onClick={() => show(count)}><IIcon glyph={GLYPH.add} /></IToolbarButton>
                        <IToolbarButton title={t("Delete")} disabled={busy || !rule.uid}
                                        onClick={() => { if(rule.uid) run((authToken) => deleteRecordAccess(authToken, rule.uid!)); }}>
                            <IIcon glyph={GLYPH.trash} />
                        </IToolbarButton>
                        <span className={KEY + "-end"}>{isNew ? `+${count + 1}/${count + 1}` : `${index + 1}/${count}`}</span>
                    </div>
                    {error && <IErrorMessage className={KEY + "-row"}>{error}</IErrorMessage>}
                </IDialogContent>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={!rules || busy || rule.roleId === undefined}
                                   onOk={() => run((authToken) => saveRecordAccess(authToken, tableId, recordId, rule))} onCancel={onClose} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const RecordAccessDialog = (props: RecordAccessDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordAccessDialog}
        props={props}
    />
}

RecordAccessDialog.key = KEY;
RecordAccessDialog.Default = DefaultRecordAccessDialog;

export default RecordAccessDialog;

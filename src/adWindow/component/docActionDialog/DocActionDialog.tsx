import './docActionDialog.css'
import {useEffect, useId, useState} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IDialogContent from "../../../components/dialog/IDialogContent";
import ISelector from "../../../components/selector/ISelector";
import runEnvRequest from "../../../env/runEnvRequest";
import {getRoleDocActions} from "../../../rest/docActionAccess";
import type {ListValue} from "../../../rest/references";
import {validDocActions, type DocStatusInfo} from "../../domain/docActions";
import useListValues from "../../../windowKit/domain/useListValues";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "docActionDialog" as const;

// AD_Reference_ID of the document actions (_Document Action).
const DOC_ACTION_REFERENCE = 135;

export interface DocActionDialogProps {
    status: DocStatusInfo;
    // The record's document type, for the role's access, and its DocAction (the one shown first).
    docTypeId: number;
    roleId: number;
    current?: string;
    onRun: (action: string) => void;
    onCancel: () => void;
}

// ZK's document action dialog (WDocActionPanel): the actions the record's status allows and the
// role may run on its document type, to choose one and run it.
const DefaultDocActionDialog = ({ status, docTypeId, roleId, current, onRun, onCancel }: DocActionDialogProps) => {
    const names = useListValues(DOC_ACTION_REFERENCE);
    // The actions the role may run, each with its description.
    const [ allowed, setAllowed ] = useState<Map<string, string>>();
    const [ failed, setFailed ] = useState<string>();
    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => getRoleDocActions(authToken, roleId, docTypeId))
            .then((actions) => { if(!cancelled) setAllowed(actions); })
            .catch((error: unknown) => { if(!cancelled) setFailed(String(error)); });
        return () => { cancelled = true; };
    }, [roleId, docTypeId]);

    const { options, defaultAction } = validDocActions(status);
    const choices: ListValue[] = allowed
        ? options.filter((action) => allowed.has(action))
            .map((action) => names.find((name) => name.value === action) ?? { value: action, name: action })
        : [];
    const first = defaultAction ?? current;
    const [ chosen, setChosen ] = useState<string>();
    const selected = chosen ?? (choices.some((choice) => choice.value === first) ? first : choices[0]?.value);
    const listId = useId();

    return (
        <IOverlay>
            <IDialog role="dialog" aria-label={t("Document action")} className="docActionDialog">
                <IDialogHeading>{t("Document Action")}</IDialogHeading>
                {/* As ZK's: the label and the list on one line, the chosen action's description under
                    them, and an empty line below. */}
                <IDialogContent className="docActionDialog-content">
                    {failed ? `${t("The actions could not be read:")} ${failed}`
                        : !allowed ? t("Loading…")
                        : choices.length === 0 ? t("No document action is allowed for this document now.")
                        : <>
                            <div className="docActionDialog-line">
                                <label htmlFor={listId}>{t("Document Action")}</label>
                                <ISelector id={listId} className="docActionDialog-list" options={choices} autoFocus
                                           selectedIndex={choices.findIndex((choice) => choice.value === selected)}
                                           optionToString={(choice) => (choice as ListValue).name}
                                           onSelect={(choice) => setChosen((choice as ListValue).value)} />
                            </div>
                            <div className="docActionDialog-line">{selected ? allowed.get(selected) : ""}</div>
                            <div className="docActionDialog-line" />
                        </>}
                </IDialogContent>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={!selected} onOk={() => selected && onRun(selected)} onCancel={onCancel} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const DocActionDialog = (props: DocActionDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultDocActionDialog}
        props={props}
    />
}

DocActionDialog.key = KEY;
DocActionDialog.Default = DefaultDocActionDialog;

export default DocActionDialog;

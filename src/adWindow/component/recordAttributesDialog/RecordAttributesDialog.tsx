import './recordAttributesDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import idempiere from "idempiere-rest-client";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import type {AttributeValues} from "../../../windowKit/domain/attributes";
import AttributeValueEditor from "../../../windowKit/component/attributeValueEditor/AttributeValueEditor";
import {loadRecordAttributes, saveRecordAttributes, type RecordAttributes} from "../../domain/recordAttributes";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "recordAttributesDialog" as const;

export interface RecordAttributesDialogProps {
    tableId: number;
    recordId: number;
    locale?: string;
    // The record's context, for an attribute's validation rule.
    resolve?: (name: string) => string | undefined;
    onClose: () => void;
}

// ZK's AttributeForm (WTableAttribute): the attributes the record's table has, and the record's values.
const DefaultRecordAttributesDialog = ({ tableId, recordId, locale, resolve, onClose }: RecordAttributesDialogProps) => {
    const [ loaded, setLoaded ] = useState<RecordAttributes>();
    const [ values, setValues ] = useState<AttributeValues>({});
    const [ saving, setSaving ] = useState(false);
    const [ error, setError ] = useState<string>();
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => dialog.current?.focus(), []);
    useEffect(() => {
        let cancelled = false;
        loadRecordAttributes(tableId, recordId).then((read) => {
            if(cancelled) return;
            setLoaded(read);
            setValues(read.values);
        }).catch((e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); });
        return () => { cancelled = true; };
    }, [tableId, recordId]);

    const save = () => {
        if(!loaded) return;
        setSaving(true);
        setError(undefined);
        saveRecordAttributes(tableId, recordId, loaded, values).then(onClose).catch(async (e: unknown) => {
            setError(idempiere.restError(e).message);
            // Those before the refused one are saved: what is stored is read again, what was typed stays.
            await loadRecordAttributes(tableId, recordId).then(setLoaded, () => undefined);
            setSaving(false);
        });
    };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key === "Escape" && !event.defaultPrevented && !saving) onClose();
    };
    return (
        <IOverlay>
            <IDialog ref={dialog} tabIndex={-1} role="dialog" aria-label={t("Table Attributes")} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading>{t("Table Attributes")}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    {!loaded && !error && <div role="status" className={KEY + "-message"}>{t("Loading…")}</div>}
                    {loaded?.attributes.map((attribute) =>
                        <AttributeValueEditor key={attribute.id} attribute={attribute} value={values[attribute.id] ?? null} readOnly={saving}
                                              locale={locale} resolve={resolve}
                                              onValueChange={(value) => setValues((current) => ({ ...current, [attribute.id]: value }))} />)}
                    {error && <IErrorMessage className={KEY + "-message"}>{error}</IErrorMessage>}
                </IDialogContent>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={!loaded || saving} onOk={save} onCancel={onClose} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const RecordAttributesDialog = (props: RecordAttributesDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordAttributesDialog}
        props={props}
    />
}

RecordAttributesDialog.key = KEY;
RecordAttributesDialog.Default = DefaultRecordAttributesDialog;

export default RecordAttributesDialog;

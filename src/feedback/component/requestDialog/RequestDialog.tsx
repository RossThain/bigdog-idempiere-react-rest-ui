import './requestDialog.css'
import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IButton from "../../../components/button/IButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ITextArea from "../../../components/textArea/ITextArea";
import {contextString, CTX} from "../../../env/context";
import runEnvRequest from "../../../env/runEnvRequest";
import useEnv from "../../../env/useEnv";
import {createRequest, type NewFile} from "../../../rest/feedback";
import type {FieldDefinition, RecordValue} from "../../../rest/types";
import {getWindowDefinition} from "../../../rest/window";
import {writeTabRecord} from "../../../rest/windowRecords";
import DialogField from "../../../windowKit/component/dialogField/DialogField";
import FieldDialog from "../../../windowKit/component/fieldDialog/FieldDialog";
import FieldEditor from "../../../windowKit/component/fieldEditor/FieldEditor";
import FileButton from "../../../windowKit/component/fileButton/FileButton";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import {isEmptyValue, toLocale, type RecordValues} from "../../../windowKit/domain/fieldValue";
import {lookupSource} from "../../../windowKit/domain/lookups";
import {searchLookup} from "../../../rest/lookups";
import readBase64 from "../../../windowKit/domain/readBase64";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "requestDialog" as const;

export interface RequestDialogProps {
    // A PNG in base64, attached to start with.
    screenshot?: string;
    onClose: () => void;
}

// AD_Window_ID of Request, a core window: its fields and defaults are read for these.
const REQUEST_WINDOW = 201;
const COLUMNS = ["R_RequestType_ID", "Priority", "Summary", "SalesRep_ID"];

// ZK's Create New Request (FeedbackRequestWindow): the kind, priority, what it is about, who it is for, and files.
const DefaultRequestDialog = ({ screenshot, onClose }: RequestDialogProps) => {
    const context = useEnv((state) => state.context);
    const [ fields, setFields ] = useState<FieldDefinition[]>();
    const [ values, setValues ] = useState<RecordValues>({});
    const [ files, setFiles ] = useState<NewFile[]>(screenshot ? [{ name: "screenshot.png", base64: screenshot }] : []);
    const [ tried, setTried ] = useState(false);
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    useEffect(() => {
        let left = false;
        (async () => {
            const definition = await runEnvRequest((authToken) => getWindowDefinition(authToken, REQUEST_WINDOW));
            const [ tab ] = definition.tabs;
            // Without its defaults, the user fills them in.
            const defaults = await runEnvRequest((authToken) => writeTabRecord(authToken, definition.slug, { tabSlug: tab.slug }, {}, false, tab.keyColumnName))
                .then((record) => record.values).catch((): RecordValues => ({}));
            // As ZK's, on the first kind there is.
            const kinds = tab.fields.find((field) => field.columnName === "R_RequestType_ID");
            const source = kinds && !defaults.R_RequestType_ID ? await lookupSource(kinds) : undefined;
            const [ first ] = source ? await runEnvRequest((authToken) => searchLookup(authToken, source, { top: 1 })) : [];
            if(first) defaults.R_RequestType_ID = { id: first.id, identifier: first.name };
            if(left) return;
            setFields(COLUMNS.flatMap((name) => tab.fields.find((field) => field.columnName === name) ?? []));
            setValues(Object.fromEntries(COLUMNS.map((name) => [name, defaults[name] ?? null])));
        })().catch((e: unknown) => { if(!left) setError(idempiere.restError(e).message); });
        return () => { left = true; };
    }, []);
    const set = (name: string, value: RecordValue) => setValues((current) => ({ ...current, [name]: value }));
    const plain = (value: RecordValue) => typeof value === "object" && value !== null ? value.id : value;
    const save = () => {
        if(!fields) return;
        setTried(true);
        const missing = fields.filter((field) => isEmptyValue(field, values[field.columnName]));
        if(missing.length > 0) return setError(`${t("Fill mandatory fields:")} ${missing.map((field) => field.name).join(", ")}`);
        setBusy(true);
        setError(undefined);
        runEnvRequest((authToken) => createRequest(authToken, { AD_Org_ID: Number(context[CTX.organizationId]),
            ...Object.fromEntries(COLUMNS.map((name) => [name, plain(values[name])])) }, files))
            .then(onClose).catch((e: unknown) => setError(idempiere.restError(e).message)).finally(() => setBusy(false));
    };
    return (
        <FieldDialog className={KEY} title={t("Create New Request")} error={error} busy={busy} okDisabled={!fields} onOk={save} onClose={onClose}
                     buttons={<FileButton label={t("Attachment")} onFile={(file) => { readBase64(file).then((base64) => setFiles((current) =>
                         [...current.filter(({ name }) => name !== file.name), { name: file.name, base64 }])).catch((e: unknown) => setError(String(e))); }} />}>
            {!fields && !error && <WindowLoading />}
            {fields?.map((field) =>
                <DialogField key={field.id} field={field} mandatory missing={tried && isEmptyValue(field, values[field.columnName])}>
                    {field.columnName === "Summary"
                        ? <ITextArea rows={8} aria-label={field.name} value={String(values.Summary ?? "")} onTextChange={(text) => set("Summary", text)} />
                        : <FieldEditor windowId={REQUEST_WINDOW} field={field} value={values[field.columnName] ?? null} readOnly={busy} mandatory
                                       locale={toLocale(contextString(context, CTX.language))} resolve={(name) => contextString(context, name)}
                                       onValueChange={(value) => set(field.columnName, value)} />}
                </DialogField>)}
            {files.map(({ name }) =>
                <div key={name} className={KEY + "-file"}>
                    <IIcon glyph={GLYPH.paperclip} /> {name}
                    <IDialogButton buttonType={IButton.type.Muted} title={t("Remove")} aria-label={t("Remove {0}", name)}
                                   onClick={() => setFiles(files.filter((file) => file.name !== name))}><IIcon glyph={GLYPH.minus} /></IDialogButton>
                </div>)}
        </FieldDialog>
    );
}

const RequestDialog = (props: RequestDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRequestDialog}
        props={props}
    />
}

RequestDialog.key = KEY;
RequestDialog.Default = DefaultRequestDialog;

export default RequestDialog;

import './attachmentDialog.css'
import {useRef, useState} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IDialogMessage from "../../../components/dialog/IDialogMessage";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ConfirmDialog from "../../../windowKit/component/confirmDialog/ConfirmDialog";
import type {AttachmentEntry as Entry} from "../../../rest/attachments";
import useAttachments from "../../domain/useAttachments";
import AttachmentEntry from "../attachmentEntry/AttachmentEntry";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "attachmentDialog" as const;

export interface AttachmentDialogProps {
    tableName: string;
    recordId: number;
    // What the record is called, for the heading.
    recordName?: string;
    onClose: () => void;
}

// ZK's attachment window (WAttachment): the record's files, to open, add or delete. The REST API
// keeps no text note with them, so ZK's text box isn't here.
const DefaultAttachmentDialog = ({ tableName, recordId, recordName, onClose }: AttachmentDialogProps) => {
    const { entries, busy, error, add, remove, open } = useAttachments(tableName, recordId);
    const [ deleting, setDeleting ] = useState<Entry>();
    const fileInput = useRef<HTMLInputElement>(null);

    return <>
        <IOverlay>
            <IDialog role="dialog" aria-label={t("Attachment")} className="attachmentDialog">
                <IDialogHeading>{t("Attachment")}{recordName ? `: ${recordName}` : ""}</IDialogHeading>
                <IDialogMessage>
                    {entries === undefined ? (error ? "" : t("Loading…"))
                        : entries.length === 0 ? t("No files attached.") : null}
                </IDialogMessage>
                {entries && entries.length > 0 && <ul className="attachmentDialog-entries">
                    {entries.map((entry) => <AttachmentEntry key={entry.name} entry={entry} disabled={busy}
                        onOpen={() => open(entry)} onDelete={() => setDeleting(entry)} />)}
                </ul>}
                {error && <IErrorMessage>{error}</IErrorMessage>}
                <input ref={fileInput} type="file" multiple className="attachmentDialog-file"
                       onChange={(event) => {
                           const files = Array.from(event.target.files ?? []);
                           event.target.value = "";
                           if(files.length) add(files);
                       }} />
                <IDialogFooter>
                    {/* Files are added and deleted as they are chosen, so there is nothing for an OK to do. */}
                    <IConfirmPanel cancelLabel={t("Close")} onCancel={onClose} initialFocus="cancel">
                        <IDialogButton disabled={busy || entries === undefined} onClick={() => fileInput.current?.click()}>
                            {busy ? t("Working…") : t("Add files")}
                        </IDialogButton>
                    </IConfirmPanel>
                </IDialogFooter>
            </IDialog>
        </IOverlay>
        {deleting && <ConfirmDialog heading={t("Delete file")} message={t("Delete {0}?", deleting.name)} icon={ConfirmDialog.questionIcon} confirmLabel={t("Delete")}
            onConfirm={() => { remove(deleting); setDeleting(undefined); }}
            onCancel={() => setDeleting(undefined)} />}
    </>;
}

const AttachmentDialog = (props: AttachmentDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAttachmentDialog}
        props={props}
    />
}

AttachmentDialog.key = KEY;
AttachmentDialog.Default = DefaultAttachmentDialog;

export default AttachmentDialog;

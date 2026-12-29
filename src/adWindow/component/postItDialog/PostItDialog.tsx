import './postItDialog.css'
import {useEffect, useState} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import ITextArea from "../../../components/textArea/ITextArea";
import runEnvRequest from "../../../env/runEnvRequest";
import {getPostIt, savePostIt, type PostIt} from "../../../rest/recordNotes";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "postItDialog" as const;

// ZK's WPostIt allows 2000 characters.
const MAX_LENGTH = 2000;

export interface PostItDialogProps {
    tableId: number;
    recordId: number;
    // What ZK's title names the record by: its key field's name and its document number or name.
    header: string;
    onClose: () => void;
    onError: (text: string) => void;
}

// ZK's toolbar Post-it (WPostIt): the record's note, to read and change; OK saves it. ZK's HTML
// tab isn't offered.
const DefaultPostItDialog = ({ tableId, recordId, header, onClose, onError }: PostItDialogProps) => {
    const [ postIt, setPostIt ] = useState<PostIt>();
    const [ text, setText ] = useState("");
    const [ saving, setSaving ] = useState(false);
    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => getPostIt(authToken, tableId, recordId))
            .then((read) => {
                if(cancelled) return;
                setPostIt(read);
                setText(read.text);
            })
            .catch((error: unknown) => { if(!cancelled) onError(String(error)); });
        return () => { cancelled = true; };
        // Read once for the record; onError may be a new function each render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tableId, recordId]);

    const save = () => {
        if(!postIt) return;
        setSaving(true);
        runEnvRequest((authToken) => savePostIt(authToken, tableId, recordId, { ...postIt, text }))
            .then(onClose)
            .catch((error: unknown) => {
                setSaving(false);
                onError(String(error));
            });
    };

    return (
        <IOverlay>
            <IDialog role="dialog" aria-label={t("Post-it")} className={KEY}>
                <IDialogHeading>{t("Post-it")} {header}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    <ITextArea className={KEY + "-text"} value={text} maxLength={MAX_LENGTH} autoFocus
                               disabled={!postIt || saving} onTextChange={setText} />
                    {postIt?.created && <div>{t("Created:")} {new Date(postIt.created).toLocaleString()}</div>}
                    {postIt?.updated && <div>{t("Updated:")} {new Date(postIt.updated).toLocaleString()}</div>}
                    <div className={KEY + "-status"}>{text.length} {text.length === MAX_LENGTH ? "=" : "<"} {MAX_LENGTH}</div>
                </IDialogContent>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={!postIt || saving} onOk={save} onCancel={onClose} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const PostItDialog = (props: PostItDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultPostItDialog}
        props={props}
    />
}

PostItDialog.key = KEY;
PostItDialog.Default = DefaultPostItDialog;

export default PostItDialog;

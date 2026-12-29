import './chatDialog.css'
import {useEffect, useState} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IButton from "../../../components/button/IButton";
import ITextArea from "../../../components/textArea/ITextArea";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import runEnvRequest from "../../../env/runEnvRequest";
import {addChatEntry, getChat, type Chat} from "../../../rest/recordNotes";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "chatDialog" as const;

export interface ChatDialogProps {
    tableId: number;
    recordId: number;
    // What ZK's title names the record by, also the chat's description when it starts.
    header: string;
    onClose: () => void;
    onError: (text: string) => void;
}

// ZK's toolbar Chat (WChat): the record's chat entries, each with who wrote it and when, and a box
// to add one. Replies to an entry aren't offered; they show under the entries.
const DefaultChatDialog = ({ tableId, recordId, header, onClose, onError }: ChatDialogProps) => {
    const [ chat, setChat ] = useState<Chat>();
    const [ text, setText ] = useState("");
    const [ adding, setAdding ] = useState(false);
    const [ reads, setReads ] = useState(0);
    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => getChat(authToken, tableId, recordId))
            .then((read) => { if(!cancelled) setChat(read); })
            .catch((error: unknown) => { if(!cancelled) onError(String(error)); });
        return () => { cancelled = true; };
        // Read again after each entry added; onError may be a new function each render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tableId, recordId, reads]);

    const add = () => {
        if(!chat || text.trim() === "") return;
        setAdding(true);
        runEnvRequest((authToken) => addChatEntry(authToken, tableId, recordId, chat.id, header, text))
            .then(() => {
                setText("");
                setReads((count) => count + 1);
            })
            .catch((error: unknown) => onError(String(error)))
            .finally(() => setAdding(false));
    };

    return (
        <IOverlay>
            <IDialog fillsPhone role="dialog" aria-label={t("Chat")} className={KEY}>
                <IDialogHeading tools={<IDialogHeadingButton title={t("Close")} onClick={onClose}>
                    <IIcon glyph={GLYPH.times} />
                </IDialogHeadingButton>}>{t("Chat")} {header}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    <ul className={KEY + "-entries"}>
                        {chat?.entries.map((entry) =>
                            <li key={entry.id} className={KEY + "-entry"}>
                                <span className={KEY + "-user"}>{entry.createdBy}: </span>
                                <span className={KEY + "-text"}>{entry.text}</span>
                                <span className={KEY + "-time"}>{new Date(entry.created).toLocaleString()}</span>
                            </li>)}
                    </ul>
                    <ITextArea className={KEY + "-new"} rows={3} value={text} autoFocus disabled={!chat || adding}
                               onTextChange={setText} />
                    <div>
                        <IButton disabled={!chat || adding || text.trim() === ""} onClick={add}>{t("Add")}</IButton>
                    </div>
                </IDialogContent>
            </IDialog>
        </IOverlay>
    );
}

const ChatDialog = (props: ChatDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultChatDialog}
        props={props}
    />
}

ChatDialog.key = KEY;
ChatDialog.Default = DefaultChatDialog;

export default ChatDialog;

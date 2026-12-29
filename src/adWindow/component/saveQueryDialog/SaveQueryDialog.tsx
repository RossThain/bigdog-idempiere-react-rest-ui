import {useId, useState, type FormEvent, type KeyboardEvent} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IInput from "../../../components/input/IInput";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "saveQueryDialog" as const;

export interface SaveQueryDialogProps {
    // Why the last save failed, shown under the name.
    error?: string;
    onSave: (name: string) => void;
    onCancel: () => void;
}

// Names a new saved query, where ZK's Saved Query box takes a name typed into it.
const DefaultSaveQueryDialog = ({ error, onSave, onCancel }: SaveQueryDialogProps) => {
    const [ name, setName ] = useState("");
    const input = useId();
    const submit = (event: FormEvent) => {
        event.preventDefault();
        // The Find dialog's own form is outside this one in the page, but not in React's tree.
        event.stopPropagation();
        if(name.trim()) onSave(name.trim());
    };
    // Escape closes this dialog only, not the Find window behind it, which skips a handled Escape.
    const keyDown = (event: KeyboardEvent) => {
        if(event.key !== "Escape") return;
        event.preventDefault();
        onCancel();
    };
    return (
        <IOverlay>
            <IDialog role="dialog" aria-labelledby={input + "-heading"}>
                <form onSubmit={submit} onKeyDown={keyDown}>
                    <IDialogHeading id={input + "-heading"}>{t("Save query")}</IDialogHeading>
                    <IDialogContent>
                        <label htmlFor={input}>{t("Name")}</label>{" "}
                        <IInput id={input} value={name} autoFocus onInputChange={setName} />
                    </IDialogContent>
                    {error && <IErrorMessage>{error}</IErrorMessage>}
                    <IDialogFooter>
                        <IConfirmPanel okSubmit okLabel={t("Save")} okDisabled={!name.trim()} onCancel={onCancel} />
                    </IDialogFooter>
                </form>
            </IDialog>
        </IOverlay>
    );
}

const SaveQueryDialog = (props: SaveQueryDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultSaveQueryDialog}
        props={props}
    />
}

SaveQueryDialog.key = KEY;
SaveQueryDialog.Default = DefaultSaveQueryDialog;

export default SaveQueryDialog;

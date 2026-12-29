import './confirmDialog.css'
import type {ReactNode} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "confirmDialog" as const;

export interface ConfirmDialogProps {
    heading: ReactNode;
    message: ReactNode;
    // Beside the message, as ZK's message box icon: ConfirmDialog.questionIcon for a question.
    icon?: ReactNode;
    // The tick's tooltip, such as Delete.
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
}

// Asks before something that can't be undone, such as deleting a record, as ZK's message box asks:
// the heading, the icon and message, and a footer with a tick to go ahead and a cross to cancel.
const DefaultConfirmDialog = ({ heading, message, icon, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) =>
    <IOverlay>
        <IDialog role="alertdialog" className="confirmDialog">
            {/* As ZK's message box: closable, its cross in the title bar cancelling. */}
            <IDialogHeading tools={<IDialogHeadingButton title={t("Close")} aria-label={t("Close")} onClick={onCancel}>
                <IIcon glyph={GLYPH.times} />
            </IDialogHeadingButton>}>{heading}</IDialogHeading>
            <IDialogContent icon={icon}>{message}</IDialogContent>
            <IDialogFooter>
                <IConfirmPanel okLabel={confirmLabel} onOk={onConfirm} onCancel={onCancel} initialFocus="cancel" />
            </IDialogFooter>
        </IDialog>
    </IOverlay>;

// ZK's z-icon-QuestionMessageBox: a question mark in a circle, large and green.
const QuestionIcon = () => <IIcon glyph={GLYPH.help} className="confirmDialog-question" />;

const ConfirmDialog = (props: ConfirmDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultConfirmDialog}
        props={props}
    />
}

ConfirmDialog.key = KEY;
ConfirmDialog.Default = DefaultConfirmDialog;
ConfirmDialog.questionIcon = <QuestionIcon />;

export default ConfirmDialog;

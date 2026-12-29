import './processLogDialog.css'
import IDialogButton from "../../../components/dialog/IDialogButton";
import IDialogButtonContainer from "../../../components/dialog/IDialogButtonContainer";
import IDialog from "../../../components/dialog/IDialog";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IOverlay from "../../../components/overlay/IOverlay";
import type {ProcessResult as Result} from "../../../rest/types";
import ProcessResult from "../processResult/ProcessResult";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "processLogDialog" as const;

export interface ProcessLogDialogProps {
    // The process's name.
    title: string;
    result: Result;
    locale?: string;
    onClose: () => void;
}

// What a process run from a window logged, as ZK's ProcessInfoDialog shows it over the window.
const DefaultProcessLogDialog = ({ title, result, locale, onClose }: ProcessLogDialogProps) =>
    <IOverlay>
        <IDialog role="dialog" aria-label={title} className={KEY} onKeyDown={(event) => {
            event.stopPropagation();
            if(event.key === "Escape") onClose();
        }}>
            <IDialogHeading>{title}</IDialogHeading>
            <IDialogContent className={KEY + "-content"}><ProcessResult result={result} locale={locale} /></IDialogContent>
            <IDialogFooter>
                <IDialogButtonContainer>
                    <IDialogButton autoFocus title={t("OK")} aria-label={t("OK")} onClick={onClose}><IIcon glyph={GLYPH.check} /></IDialogButton>
                </IDialogButtonContainer>
            </IDialogFooter>
        </IDialog>
    </IOverlay>;

const ProcessLogDialog = (props: ProcessLogDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessLogDialog}
        props={props}
    />
}

ProcessLogDialog.key = KEY;
ProcessLogDialog.Default = DefaultProcessLogDialog;

export default ProcessLogDialog;

import './iDialog.css'
import type {ComponentProps} from "react";
import IButton from "../button/IButton";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";
import IDialogButton from "./IDialogButton";
import ComponentRenderer from "../../registry/ComponentRenderer";
import {t} from "../../registry/translate";

const KEY = "iConfirmPanel" as const;

export interface IConfirmPanelProps extends ComponentProps<"div"> {
    // What OK does; or `okSubmit` to submit the form the panel is in. With neither, there is no OK.
    onOk?: () => void;
    okSubmit?: boolean;
    // OK's tooltip, such as Delete or Save.
    okLabel?: string;
    okDisabled?: boolean;
    // None: only OK, as ZK's panel for what is just looked at.
    onCancel?: () => void;
    // Cancel's tooltip, such as Close.
    cancelLabel?: string;
    // Which button has the focus when the dialog opens.
    initialFocus?: "ok" | "cancel";
}

// ZK's ConfirmPanel: OK, a tick, and Cancel, a cross, icons only and named by their tooltips, at the
// right. Anything given as children (New, Reset, Upload...) sits on the left. OK is blue while it can
// be pressed, grey while it can't. Put it in an IDialogFooter, or a dialog's own footer line.
const DefaultIConfirmPanel = ({ className, onOk, okSubmit, okLabel = t("OK"), okDisabled, onCancel, cancelLabel = t("Cancel"),
                                  initialFocus, children, ...rest }: IConfirmPanelProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    const hasOk = onOk !== undefined || okSubmit;
    return (
        <div {...rest} className={appliedClass}>
            {children}
            <span className={KEY + "-buttons"}>
                {hasOk &&
                    <IDialogButton type={okSubmit ? "submit" : "button"} onClick={onOk} disabled={okDisabled}
                                   buttonType={okDisabled ? IButton.type.Muted : IButton.type.Primary}
                                   title={okLabel} aria-label={okLabel} autoFocus={initialFocus === "ok"}>
                        <IIcon glyph={GLYPH.check} />
                    </IDialogButton>}
                {onCancel &&
                    <IDialogButton buttonType={IButton.type.Muted} onClick={onCancel}
                                   title={cancelLabel} aria-label={cancelLabel} autoFocus={initialFocus === "cancel"}>
                        <IIcon glyph={GLYPH.times} />
                    </IDialogButton>}
            </span>
        </div>
    )
}

const IConfirmPanel = (props: IConfirmPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIConfirmPanel}
        props={props}
    />
}

IConfirmPanel.key = KEY;
IConfirmPanel.Default = DefaultIConfirmPanel;

export default IConfirmPanel;

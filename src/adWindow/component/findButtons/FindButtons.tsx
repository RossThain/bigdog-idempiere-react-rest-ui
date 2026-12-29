import './findButtons.css'
import type {ComponentProps} from "react";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "findButtons" as const;

export interface FindButtonsProps extends ComponentProps<"div"> {
    // Closes the panel and starts a new record; left out, there is no New button.
    onNew?: () => void;
    // Without one, as the Advanced tab's, there is no Reset.
    onReset?: () => void;
    onCancel: () => void;
}

// The find panel's footer line, as ZK's: New and Reset on the left; OK, which submits the panel's
// form, and Cancel on the right.
const DefaultFindButtons = ({ className, onNew, onReset, onCancel, ...rest }: FindButtonsProps) =>
    <div {...rest} className={"findButtons" + (className ? " " + className : "")}>
        <IConfirmPanel okSubmit onCancel={onCancel}>
            {onNew &&
                <IDialogButton title={t("New record")} aria-label={t("New record")} onClick={onNew}><IIcon glyph={GLYPH.add} /></IDialogButton>}
            {onReset &&
                <IDialogButton title={t("Reset")} aria-label={t("Reset")} onClick={onReset}><IIcon glyph={GLYPH.undo} /></IDialogButton>}
        </IConfirmPanel>
    </div>;

const FindButtons = (props: FindButtonsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFindButtons}
        props={props}
    />
}

FindButtons.key = KEY;
FindButtons.Default = DefaultFindButtons;

export default FindButtons;

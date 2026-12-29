import './processButtons.css'
import type {ComponentProps, ReactNode} from "react";
import IButton from "../../../components/button/IButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "processButtons" as const;

export interface ProcessButtonsProps extends ComponentProps<"div"> {
    // The process has run and its result shows.
    finished: boolean;
    onStart: () => void;
    onParameter: () => void;
    // None where nothing can close it.
    onClose?: () => void;
    // A line over the buttons; `children` are at their left.
    above?: ReactNode;
}

// The bar under a process, as ZK's bottom-parameter-layout: OK and Cancel, then Parameter, back to the
// parameters, and Close Window once it has run.
const DefaultProcessButtons = ({ className, finished, onStart, onParameter, onClose, above, children, ...rest }: ProcessButtonsProps) =>
    <div {...rest} className={KEY + (className ? " " + className : "")}>
        {above}
        <div className={KEY + "-row"}>
            {children}
            <div className={KEY + "-buttons"}>
                <IButton buttonType={IButton.type.Primary} onClick={finished ? onParameter : onStart}>
                    <IIcon glyph={finished ? GLYPH.undo : GLYPH.check} /> {finished ? t("Parameter") : t("OK")}
                </IButton>
                {onClose &&
                    <IButton buttonType={IButton.type.Muted} onClick={onClose}>
                        <IIcon glyph={GLYPH.times} /> {finished ? t("Close Window") : t("Cancel")}
                    </IButton>}
            </div>
        </div>
    </div>;

const ProcessButtons = (props: ProcessButtonsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessButtons}
        props={props}
    />
}

ProcessButtons.key = KEY;
ProcessButtons.Default = DefaultProcessButtons;

export default ProcessButtons;

import './recordNavigator.css'
import type {ComponentProps} from "react";
import IButton from "../../../components/button/IButton";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "recordNavigator" as const;

export interface RecordNavigatorProps extends ComponentProps<"span"> {
    // "3/3403", the shown record's place.
    status?: string;
    // Opens the record's info; none where there is no saved record.
    onStatusClick?: () => void;
    // First, previous, next and last record, either side of the status; none shows no buttons.
    onStep?: (by: 1 | -1) => void;
    onEnd?: (end: "first" | "last") => void;
    canStepBack?: boolean;
    canStepForward?: boolean;
    // The buttons' keys in their tooltips.
    showKeys?: boolean;
}

// The record's place among the tab's, between the first and previous, and the next and last record
// buttons, as in ZK's breadcrumb and detail pane.
const DefaultRecordNavigator = ({ className, status, onStatusClick, onStep, onEnd, canStepBack = false, canStepForward = false,
                                    showKeys = false, ...rest }: RecordNavigatorProps) => {
    const title = (name: string, key: string) => showKeys ? `${name} (${key})` : name;
    return (
        <span {...rest} className={KEY + (className ? " " + className : "")}>
            {onEnd &&
                <IToolbarButton className="recordNavigator-nav recordNavigator-end" title={title("First record", "Alt+Home")} disabled={!canStepBack} onClick={() => onEnd("first")}>
                    <IIcon glyph={GLYPH.angleDoubleLeft} />
                </IToolbarButton>}
            {onStep &&
                <IToolbarButton className="recordNavigator-nav" title={title("Previous record", "Alt+Left")} disabled={!canStepBack} onClick={() => onStep(-1)}>
                    <IIcon glyph={GLYPH.arrowLeft} />
                </IToolbarButton>}
            {status && (onStatusClick
                ? <IButton buttonType={IButton.type.Link} className="recordNavigator-status" title={t("Record Info")} onClick={onStatusClick}>{status}</IButton>
                : <span className="recordNavigator-status">{status}</span>)}
            {onStep &&
                <IToolbarButton className="recordNavigator-nav" title={title("Next record", "Alt+Right")} disabled={!canStepForward} onClick={() => onStep(1)}>
                    <IIcon glyph={GLYPH.arrowRight} />
                </IToolbarButton>}
            {onEnd &&
                <IToolbarButton className="recordNavigator-nav recordNavigator-end" title={title("Last record", "Alt+End")} disabled={!canStepForward} onClick={() => onEnd("last")}>
                    <IIcon glyph={GLYPH.angleDoubleRight} />
                </IToolbarButton>}
        </span>
    );
}

const RecordNavigator = (props: RecordNavigatorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordNavigator}
        props={props}
    />
}

RecordNavigator.key = KEY;
RecordNavigator.Default = DefaultRecordNavigator;

export default RecordNavigator;

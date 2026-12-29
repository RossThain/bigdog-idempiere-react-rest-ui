import './recordDetailSwitch.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "recordDetailSwitch" as const;

export interface RecordDetailSwitchProps extends Omit<ComponentProps<"div">, "onChange"> {
    // The shown tab's name, for the record's side.
    recordLabel: string;
    // Whether the detail tabs show, in the record's place.
    details: boolean;
    // A record not saved yet has no details to show.
    canShowDetails: boolean;
    onDetailsChange: (details: boolean) => void;
}

// On a small screen a window shows its record or its detail tabs, not one above the other: this
// switches between the two.
const DefaultRecordDetailSwitch = ({ className, recordLabel, details, canShowDetails, onDetailsChange, ...rest }: RecordDetailSwitchProps) => {
    const choice = (label: string, chosen: boolean, value: boolean, disabled = false) =>
        <button type="button" aria-pressed={chosen} disabled={disabled}
                className={"recordDetailSwitch-choice" + (chosen ? " selected" : "")}
                onClick={() => onDetailsChange(value)}>{label}</button>;
    return (
        <div {...rest} role="group" aria-label={t("Show")} className={KEY + (className ? " " + className : "")}>
            {choice(recordLabel, !details, false)}
            {choice("Details", details, true, !canShowDetails)}
        </div>
    )
}

const RecordDetailSwitch = (props: RecordDetailSwitchProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordDetailSwitch}
        props={props}
    />
}

RecordDetailSwitch.key = KEY;
RecordDetailSwitch.Default = DefaultRecordDetailSwitch;

export default RecordDetailSwitch;

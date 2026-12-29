import './datePickerButton.css'
import type {ComponentProps} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "datePickerButton" as const;

export interface DatePickerButtonProps extends ComponentProps<"button"> {}

// The calendar button at the right end of a date field, as ZK's date box.
const DefaultDatePickerButton = ({ className, type = "button", ...rest }: DatePickerButtonProps) =>
    <button aria-label={t("Choose a date")} title={t("Choose a date")} tabIndex={-1} {...rest} type={type}
            className={"datePickerButton" + (className ? " " + className : "")}>
        <IIcon glyph={GLYPH.calendar} />
    </button>;

const DatePickerButton = (props: DatePickerButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultDatePickerButton}
        props={props}
    />
}

DatePickerButton.key = KEY;
DatePickerButton.Default = DefaultDatePickerButton;

export default DatePickerButton;

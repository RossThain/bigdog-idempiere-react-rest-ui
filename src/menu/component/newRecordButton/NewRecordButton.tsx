import './newRecordButton.css'
import type {ComponentProps} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "newRecordButton" as const;

export interface NewRecordButtonProps extends ComponentProps<"button"> {
    onNewRecord: () => void;
}

// ZK's "+" on a window's menu entry: opens the window on a new record, without the entry's own click.
const DefaultNewRecordButton = ({ className, onNewRecord, onClick, ...rest }: NewRecordButtonProps) =>
    <button type="button" title={t("New record")} {...rest} className={KEY + (className ? " " + className : "")}
            onClick={(event) => {
                event.stopPropagation();
                onClick?.(event);
                onNewRecord();
            }}>
        <IIcon glyph={GLYPH.add} />
    </button>;

const NewRecordButton = (props: NewRecordButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultNewRecordButton}
        props={props}
    />
}

NewRecordButton.key = KEY;
NewRecordButton.Default = DefaultNewRecordButton;

export default NewRecordButton;

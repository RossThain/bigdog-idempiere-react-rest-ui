import './dialogField.css'
import type {ReactNode} from "react";
import {DISPLAY_TYPE, type FieldDefinition} from "../../../rest/types";
import FormCell from "../formCell/FormCell";
import FormLabel from "../formLabel/FormLabel";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "dialogField" as const;

export interface DialogFieldProps {
    field: FieldDefinition;
    mandatory?: boolean;
    // Mandatory and still empty.
    missing?: boolean;
    children: ReactNode;
}

// A line of a field's dialog: a label and its editor. A yes/no's editor has its name itself.
const DefaultDialogField = ({ field, mandatory, missing, children }: DialogFieldProps) =>
    <div className={KEY}>
        {field.displayType === DISPLAY_TYPE.yesNo ? <span /> : <FormLabel field={field} mandatory={mandatory} />}
        <FormCell missing={missing}>{children}</FormCell>
    </div>;

const DialogField = (props: DialogFieldProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultDialogField}
        props={props}
    />
}

DialogField.key = KEY;
DialogField.Default = DefaultDialogField;

export default DialogField;

import './recordForm.css'
import type {ComponentProps} from "react";
import IGroupBox from "../../../components/groupBox/IGroupBox";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import type {RecordValue, TabDefinition} from "../../../rest/types";
import type {FieldState} from "../../domain/fieldLogic";
import {formLayout} from "../../domain/tabLayout";
import type {RecordValues} from "../../domain/fieldValue";
import FormRow from "../formRow/FormRow";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "recordForm" as const;

export interface RecordFormProps extends ComponentProps<"div"> {
    windowId: number;
    tab: TabDefinition;
    values: RecordValues;
    fieldStates: Record<string, FieldState>;
    readOnly: boolean;
    locale?: string;
    onValueChange?: (columnName: string, value: RecordValue) => void;
    // Several values chosen at once for a field: see FieldEditorProps.
    onValuesChange?: (columnName: string, values: RecordValue[]) => void;
    resolve?: (name: string) => string | undefined;
    missing?: string[];
    // What a button field does, when the window handles it; others are shown disabled.
    buttonAction?: (columnName: string) => (() => void) | undefined;
    // What clicking a field's label does: zoom to its value's record, when it has one.
    zoomAction?: (columnName: string) => (() => void) | undefined;
    // What a right click on a field does: opens its menu, when it has one.
    fieldMenu?: (columnName: string) => ((at: IContextMenuPoint) => void) | undefined;
}

// LABEL group: a heading line that doesn't close.
const LABEL_GROUP = "L";

// One record laid out as ZK's form: rows of labels and values, in field groups.
const DefaultRecordForm = ({ className, windowId, tab, values, fieldStates, readOnly, locale, onValueChange, onValuesChange, resolve, missing, buttonAction, zoomAction, fieldMenu, ...rest }: RecordFormProps) => {
    const layout = formLayout(tab);
    return (
        <div {...rest} className={"recordForm" + (className ? " " + className : "")}>
            <div className="recordForm-body">
                {layout.sections.map((section, index) => {
                    // As ZK's (`ADTabpanel.dynamicDisplay`): a group with none of its fields shown isn't either.
                    if(!section.rows.some((row) => row.cells.some((cell) => fieldStates[cell.field.columnName]?.displayed ?? true))) return null;
                    const rows = section.rows.map((row, rowIndex) =>
                        <FormRow key={rowIndex} row={row} columns={layout.columns} windowId={windowId} values={values}
                                 fieldStates={fieldStates} readOnly={readOnly} locale={locale}
                                 onValueChange={onValueChange} onValuesChange={onValuesChange} resolve={resolve} missing={missing} buttonAction={buttonAction} zoomAction={zoomAction} fieldMenu={fieldMenu} />);
                    if(!section.group) return <div key={index}>{rows}</div>;
                    return <IGroupBox key={index} title={section.group.name}
                                      collapsible={section.group.type !== LABEL_GROUP}
                                      defaultCollapsed={section.group.collapsed}>
                        {rows}
                    </IGroupBox>;
                })}
            </div>
        </div>
    )
}

const RecordForm = (props: RecordFormProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordForm}
        props={props}
    />
}

RecordForm.key = KEY;
RecordForm.Default = DefaultRecordForm;

export default RecordForm;

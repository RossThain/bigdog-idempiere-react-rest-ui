import './formRow.css'
import type {ComponentProps, CSSProperties} from "react";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import type {RecordValue} from "../../../rest/types";
import {isEmptyValue, type RecordValues} from "../../domain/fieldValue";
import type {FieldState} from "../../domain/fieldLogic";
import type {FormRow as FormRowLayout} from "../../domain/tabLayout";
import FieldEditor from "../fieldEditor/FieldEditor";
import FormLabel from "../formLabel/FormLabel";
import FormHeading from "../formHeading/FormHeading";
import FormCell from "../formCell/FormCell";
import {dictionaryStyle, editorResolver} from "../../domain/dictionaryStyle";
import {showsHelp} from "../../domain/useFieldHelp";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "formRow" as const;

export interface FormRowProps extends ComponentProps<"div"> {
    row: FormRowLayout;
    // Label and value columns; the grid adds a narrow margin after them, as ZK's form does.
    columns: number;
    windowId: number;
    values: RecordValues;
    fieldStates: Record<string, FieldState>;
    readOnly: boolean;
    locale?: string;
    onValueChange?: (columnName: string, value: RecordValue) => void;
    // Several values chosen at once for a field: see FieldEditorProps.
    onValuesChange?: (columnName: string, values: RecordValue[]) => void;
    resolve?: (name: string) => string | undefined;
    // Columns a refused save named as needing a value; marked even if the form would not mark them.
    missing?: string[];
    // What a button field does, when the window handles it; others are shown disabled.
    buttonAction?: (columnName: string) => (() => void) | undefined;
    // What clicking a field's label does: zoom to its value's record, when it has one.
    zoomAction?: (columnName: string) => (() => void) | undefined;
    // What a right click on a field does: opens its menu, when it has one.
    fieldMenu?: (columnName: string) => ((at: IContextMenuPoint) => void) | undefined;
}

// One line of the form: labels and values in the columns the layout gave them. A field hidden by
// its display logic leaves its place empty.
const DefaultFormRow = ({ className, row, columns, windowId, values, fieldStates, readOnly, locale, onValueChange, onValuesChange, resolve, missing, buttonAction, zoomAction, fieldMenu, style,
                    ...rest }: FormRowProps) => {
    const shown = row.cells.filter((cell) => fieldStates[cell.field.columnName]?.displayed ?? true);
    if(shown.length === 0) return null;
    // The places go in as variables, so on a narrow window the CSS can lay the cells out another way.
    const gridStyle = { ...style, "--form-row-columns": columns } as CSSProperties;
    return (
        <div {...rest} className={"formRow" + (className ? " " + className : "")} style={gridStyle}>
            {shown.map((cell) => {
                const place = { "--form-cell-column": cell.column, "--form-cell-span": cell.span } as CSSProperties;
                const state = fieldStates[cell.field.columnName];
                const key = cell.kind + cell.field.id;
                const editable = !readOnly && (state?.editable ?? false);
                const styleResolve = editorResolver(resolve, { gridView: false, readOnly: !editable,
                    zoomable: zoomAction?.(cell.field.columnName) !== undefined, mandatory: state?.mandatory ?? false });
                // As ZK's `WEditor.isMandatoryStyle`: an editable mandatory field that is empty is marked
                // red, label and box, from the moment it shows, not only after a save is refused.
                const refused = missing?.includes(cell.field.columnName) ?? false;
                const isMissing = refused || (editable && (state?.mandatory ?? false)
                    && isEmptyValue(cell.field, values[cell.field.columnName]));
                if(cell.kind === "heading") return <FormHeading key={key} style={place}>{cell.field.name}</FormHeading>;
                if(cell.kind === "label") return <FormLabel key={key} style={{ ...dictionaryStyle(cell.field.labelStyle, styleResolve), ...place }} field={cell.field} mandatory={state?.mandatory}
                                                                   missing={isMissing} onZoom={zoomAction?.(cell.field.columnName)} onMenu={fieldMenu?.(cell.field.columnName)} />;
                return <FormCell key={key} missing={isMissing} style={place} onFocus={showsHelp(cell.field)} onMenu={fieldMenu?.(cell.field.columnName)}
                            title={refused ? t("{0} must be filled", cell.field.name) : undefined}>
                    <FieldEditor windowId={windowId} field={cell.field} value={values[cell.field.columnName] ?? null}
                                 readOnly={!editable} mandatory={state?.mandatory ?? false}
                                 style={dictionaryStyle(cell.field.fieldStyle, styleResolve)}
                                 locale={locale} resolve={resolve}
                                 onButtonClick={buttonAction?.(cell.field.columnName)}
                                 onValueChange={onValueChange && ((value) => onValueChange(cell.field.columnName, value))}
                                 onFieldChange={onValueChange}
                                 onValuesChange={onValuesChange && ((values) => onValuesChange(cell.field.columnName, values))} />
                </FormCell>;
            })}
        </div>
    )
}

const FormRow = (props: FormRowProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFormRow}
        props={props}
    />
}

FormRow.key = KEY;
FormRow.Default = DefaultFormRow;

export default FormRow;

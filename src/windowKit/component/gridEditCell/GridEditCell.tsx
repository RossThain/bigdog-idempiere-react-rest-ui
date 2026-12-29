import './gridEditCell.css'
import type {CSSProperties} from "react";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import useMenuEvent from "../../domain/useMenuEvent";
import type {FieldDefinition, RecordValue} from "../../../rest/types";
import ITableCell from "../../../components/table/ITableCell";
import FieldEditor from "../fieldEditor/FieldEditor";
import {isEmptyValue} from "../../domain/fieldValue";
import type {FieldState} from "../../domain/fieldLogic";
import {dictionaryStyle, editorResolver} from "../../domain/dictionaryStyle";
import {showsHelp} from "../../domain/useFieldHelp";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "gridEditCell" as const;

export interface GridEditCellProps {
    windowId: number;
    field: FieldDefinition;
    value: RecordValue;
    state?: FieldState;
    readOnly: boolean;
    locale?: string;
    onValueChange: (value: RecordValue) => void;
    // Several values chosen at once: see FieldEditorProps.
    onValuesChange?: (values: RecordValue[]) => void;
    // Sets another field of the row: see FieldEditorProps.
    onFieldChange?: (columnName: string, value: RecordValue) => void;
    resolve?: (name: string) => string | undefined;
    // A save was refused for this field being empty.
    refused?: boolean;
    // Opens the field's right-click menu.
    onMenu?: (at: IContextMenuPoint) => void;
    // For its place in the grid: frozen.
    className?: string;
    style?: CSSProperties;
}

// One field of the row being edited in the grid: its editor, as ZK's grid edits the current row in
// place. An empty mandatory field is marked as in the form.
const DefaultGridEditCell = ({ windowId, field, value, state, readOnly, locale, onValueChange, onValuesChange, onFieldChange, resolve, refused, onMenu, className, style }: GridEditCellProps) => {
    const onContextMenu = useMenuEvent(onMenu);
    const editable = !readOnly && (state?.editable ?? false);
    const mandatory = state?.mandatory ?? false;
    const missing = refused || (editable && mandatory && isEmptyValue(field, value));
    const styleResolve = editorResolver(resolve, { gridView: true, readOnly: !editable, zoomable: false, mandatory });
    return <ITableCell className={"gridEditCell" + (missing ? " missing" : "") + (className ? " " + className : "")} style={style} onContextMenu={onContextMenu} onFocus={showsHelp(field)}
                       title={refused ? t("{0} must be filled", field.name) : undefined}>
        <FieldEditor windowId={windowId} field={field} value={value} readOnly={!editable} mandatory={mandatory}
                     style={dictionaryStyle(field.fieldStyle, styleResolve)} locale={locale} resolve={resolve}
                     onValueChange={onValueChange} onValuesChange={onValuesChange} onFieldChange={onFieldChange} />
    </ITableCell>;
}

const GridEditCell = (props: GridEditCellProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultGridEditCell}
        props={props}
    />
}

GridEditCell.key = KEY;
GridEditCell.Default = DefaultGridEditCell;

export default GridEditCell;

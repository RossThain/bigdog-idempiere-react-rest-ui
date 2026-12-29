import './recordGrid.css'
import {useCallback, useEffect, useRef, useState, type ComponentProps, type CSSProperties} from "react";
import IContextMenu, {type IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import ITable from "../../../components/table/ITable";
import ITableHeaderCell from "../../../components/table/ITableHeaderCell";
import ITableRow from "../../../components/table/ITableRow";
import ITableCell from "../../../components/table/ITableCell";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import type {FieldDefinition, RecordValue, TabDefinition} from "../../../rest/types";
import GridCell from "../gridCell/GridCell";
import GridEditCell from "../gridEditCell/GridEditCell";
import type {RecordValues} from "../../domain/fieldValue";
import type {FieldState} from "../../domain/fieldLogic";
import RecordGridEmpty from "../recordGridEmpty/RecordGridEmpty";
import {gridFields} from "../../domain/tabLayout";
import {withoutEmptyColumns} from "../../domain/gridLayout";
import {gridColumnWidth} from "../../domain/gridColumnWidth";
import type {TabRecords} from "../../domain/tabRecords";
import type {RecordPage} from "../../../rest/windowRecords";
import {MEDIA, useMediaQuery} from "../../../theme/media";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "recordGrid" as const;

// The current record, edited in the grid as ZK's grid edits its current row: its values and how to
// change them. A new record is a row of its own, last.
export interface RecordGridEditing {
    windowId: number;
    values: RecordValues;
    fieldStates: Record<string, FieldState>;
    readOnly: boolean;
    isNew: boolean;
    onValueChange: (columnName: string, value: RecordValue) => void;
    // Several values chosen at once for a field: see FieldEditorProps.
    onValuesChange?: (columnName: string, values: RecordValue[]) => void;
    resolve?: (name: string) => string | undefined;
    // Columns a refused save named as needing a value.
    missing?: string[];
    // What a right click on a field does: opens its menu, when it has one.
    fieldMenu?: (columnName: string) => ((at: IContextMenuPoint) => void) | undefined;
}

export interface RecordGridProps extends ComponentProps<"div"> {
    tab: TabDefinition;
    records: TabRecords;
    locale?: string;
    // `cell`: which of the row's cells was clicked.
    onRowSelect: (row: number, cell?: number) => void;
    // A double click: show the record on its own.
    onRowOpen?: (row: number) => void;
    onSortBy?: (columnName: string) => void;
    // Shown when the tab has no records; ZK's FindZeroRecords message, "No Records found", by default.
    emptyText?: string;
    // Told the ticked rows' places in the page each time they change.
    onCheckedRowsChange?: (rows: number[]) => void;
    editing?: RecordGridEditing;
    // The current row is edited all the time, not from a double click: the Quick Form's.
    editCurrent?: boolean;
    // A column's edge was dragged: its new width in px.
    onColumnResize?: (fieldId: number, width: number) => void;
}

// A tab's records as a grid, as ZK's grid view: the grid's columns, sortable, the current record
// marked. First, as ZK's selection column, a check box on each row to tick it, and one in the heading
// that ticks every row shown, or unticks them all when they all are. Clicking a row makes it the
// current record without ticking it, as in ZK; the ticks are cleared when another page loads. Then,
// as ZK's current row indicator, the current row's edit button, which opens it as a double click does.
// Those two stay in sight as it scrolls sideways, and a right click on a heading freezes the columns up to it too,
// until it is reset; not with a finger, as ZK's.
const DefaultRecordGrid = ({ className, tab, records, locale, onRowSelect, onRowOpen, onSortBy, emptyText = t("No Records found"), onCheckedRowsChange, editing, editCurrent, onColumnResize,
                      ...rest }: RecordGridProps) => {
    const fields = tab.hideEmptyColumns ? withoutEmptyColumns(gridFields(tab), records.page?.records ?? [], editing) : gridFields(tab);
    // The column being dragged, which only this grid follows until it is let go.
    const [ dragging, setDragging ] = useState<{ fieldId: number; width: number }>();
    // ZK's column widths, the table as wide as they are together, so each holds its width.
    const widths = fields.map((field, index) => dragging?.fieldId === field.id ? dragging.width : gridColumnWidth(field, index));
    const tableWidth = widths.reduce((total, width) => total + width, 0);
    // The ticks, with the page they are for.
    const [ checked, setChecked ] = useState<{ page: RecordPage | null; rows: number[] }>({ page: null, rows: [] });
    const checkedRows = checked.page === records.page ? checked.rows : [];
    const count = records.page?.records.length ?? 0;
    // A new record's row is ticked as any other: its place is after the page's rows, where it goes
    // once saved.
    const newIndex = editing?.isNew ? count : -1;
    const rowCount = count + (editing?.isNew ? 1 : 0);
    const allChecked = rowCount > 0 && checkedRows.length === rowCount;
    const check = (rows: number[]) => {
        setChecked({ page: records.page, rows });
        onCheckedRowsChange?.(rows);
    };
    const toggle = (index: number) =>
        check(checkedRows.includes(index) ? checkedRows.filter((row) => row !== index) : [...checkedRows, index]);
    const { page, row, query, loading } = records;
    // A new record's row is scrolled to once, when it appears.
    const scrollToNew = useCallback((element: HTMLTableRowElement | null) => element?.scrollIntoView({ block: "nearest" }), []);
    // As ZK's grid: a row shows its values until a double click on one of its fields starts editing
    // it, the field clicked taking the focus. A new record's row is edited from the start.
    const [ editId, setEditId ] = useState<number>();
    const focusCell = useRef<number>(undefined);
    const touch = useMediaQuery(MEDIA.touch);
    const container = useRef<HTMLDivElement>(null);
    // The last frozen column; -1 for none but the first two.
    const [ frozen, setFrozen ] = useState(-1);
    const [ headingMenu, setHeadingMenu ] = useState<{ at: IContextMenuPoint; index: number }>();
    const freeze = (index: number): { className?: string; style?: CSSProperties } => touch || index > frozen ? {} : {
        className: "recordGrid-frozen",
        style: { left: `calc(${widths.slice(0, index).reduce((total, width) => total + width, 0)}px + var(--record-grid-check-width) + var(--record-grid-indicator-width))` },
    };
    const currentRecord = page && row >= 0 ? page.records[row] : undefined;
    const editedRow = editing && !editing.isNew && currentRecord !== undefined && (editCurrent || currentRecord.id === editId) ? row : -1;
    useEffect(() => {
        const cellIndex = focusCell.current;
        if(cellIndex === undefined || editedRow < 0) return;
        focusCell.current = undefined;
        const cell = container.current?.querySelector<HTMLTableRowElement>("tr.recordGrid-editing")?.cells[cellIndex];
        cell?.querySelector<HTMLElement>("input, textarea, select, button")?.focus();
    });
    const editCells = (keyPrefix: string) => editing && fields.map((field, index) =>
        <GridEditCell key={keyPrefix + field.id} {...freeze(index)} windowId={editing.windowId} field={field}
                      value={editing.values[field.columnName] ?? null} state={editing.fieldStates[field.columnName]}
                      readOnly={editing.readOnly} locale={locale} resolve={editing.resolve}
                      refused={editing.missing?.includes(field.columnName)} onMenu={editing.fieldMenu?.(field.columnName)}
                      onValueChange={(value) => editing.onValueChange(field.columnName, value)}
                      onFieldChange={editing.onValueChange}
                      onValuesChange={editing.onValuesChange && ((values) => editing.onValuesChange!(field.columnName, values))} />);
    const sortOf = (field: FieldDefinition) => query.sortColumn !== field.columnName ? undefined
        : query.descending ? ITableHeaderCell.sort.Descending : ITableHeaderCell.sort.Ascending;

    return (
        <div {...rest} ref={container} className={"recordGrid" + (loading ? " loading" : "") + (touch ? "" : " freezes") + (className ? " " + className : "")}>
            <ITable style={{ width: `calc(${tableWidth}px + var(--record-grid-check-width) + var(--record-grid-indicator-width))` }}>
                <thead>
                    <tr>
                        <ITableHeaderCell className="recordGrid-check">
                            <ICheckBox isChecked={allChecked} disabled={rowCount === 0} aria-label={t("Select all")}
                                       onCheckChanged={() => check(allChecked ? [] : Array.from({ length: rowCount }, (_, index) => index))} />
                        </ITableHeaderCell>
                        <ITableHeaderCell className="recordGrid-indicator" />
                        {fields.map((field, index) =>
                            <ITableHeaderCell key={field.id} title={field.description} sort={sortOf(field)}
                                              className={freeze(index).className} style={{ ...freeze(index).style, width: widths[index] }}
                                              // The Quick Form's grid has none, as ZK's.
                                              onContextMenu={touch || editCurrent ? undefined : (event) => {
                                                  event.preventDefault();
                                                  setHeadingMenu({ at: { x: event.clientX, y: event.clientY }, index });
                                              }}
                                              onResize={onColumnResize && ((width, done) => {
                                                  setDragging(done ? undefined : { fieldId: field.id, width });
                                                  if(done) onColumnResize(field.id, width);
                                              })}
                                              onSort={onSortBy && (() => onSortBy(field.columnName))}>
                                {field.name}
                            </ITableHeaderCell>)}
                    </tr>
                </thead>
                <tbody>
                    {page?.records.map((record, index) =>
                        <ITableRow key={record.id ?? index} selected={index === row && !editing?.isNew}
                                   className={index === editedRow ? "recordGrid-editing" : undefined}
                                   // Clicking the current row again, or into its editors, keeps it.
                                   onClick={(event) => {
                                       // A tap opens the record: a finger has no double click.
                                       if(touch && onRowOpen && !editCurrent && index !== editedRow) return onRowOpen(index);
                                       if(index === row && !(editCurrent && editing?.isNew)) return;
                                       setEditId(undefined);
                                       onRowSelect(index, (event.target as HTMLElement).closest("td")?.cellIndex);
                                   }}
                                   // A double click edits the row where the grid can, else opens it; it
                                   // shouldn't also select its text, except in the row being edited, where
                                   // it selects a word in an editor.
                                   onDoubleClick={(event) => {
                                       if(index === editedRow || editCurrent) return;
                                       if(!editing) return onRowOpen?.(index);
                                       focusCell.current = (event.target as HTMLElement).closest("td")?.cellIndex;
                                       setEditId(record.id);
                                       if(index !== row) onRowSelect(index);
                                   }}
                                   onMouseDown={(event) => { if(event.detail > 1 && index !== editedRow) event.preventDefault(); }}>
                            <ITableCell className="recordGrid-check" cellAlign={ITableCell.align.Center}
                                        onClick={(event) => event.stopPropagation()}
                                        onDoubleClick={(event) => event.stopPropagation()}>
                                <ICheckBox isChecked={checkedRows.includes(index)} aria-label={t("Select")}
                                           onCheckChanged={() => toggle(index)} />
                            </ITableCell>
                            <ITableCell className="recordGrid-indicator" cellAlign={ITableCell.align.Center}
                                        onDoubleClick={(event) => event.stopPropagation()}>
                                {index === row && onRowOpen &&
                                    <button type="button" className="recordGrid-edit" title={t("Edit record")} aria-label={t("Edit record")}
                                            onClick={(event) => { event.stopPropagation(); onRowOpen(index); }}>
                                        <IIcon glyph={GLYPH.edit} />
                                    </button>}
                            </ITableCell>
                            {index === editedRow ? editCells("edit")
                                : fields.map((field, column) => <GridCell key={field.id} {...freeze(column)} field={field} record={record} locale={locale} />)}
                        </ITableRow>)}
                    {editing?.isNew &&
                        <ITableRow className="recordGrid-new"
                                   ref={scrollToNew}>
                            <ITableCell className="recordGrid-check" cellAlign={ITableCell.align.Center}>
                                <ICheckBox isChecked={checkedRows.includes(newIndex)} aria-label={t("Select")}
                                           onCheckChanged={() => toggle(newIndex)} />
                            </ITableCell>
                            <ITableCell className="recordGrid-indicator" />
                            {editCells("new")}
                        </ITableRow>}
                </tbody>
            </ITable>
            {(!page || page.records.length === 0) && !loading && !editing?.isNew &&
                <RecordGridEmpty>{emptyText}</RecordGridEmpty>}
            {headingMenu && <IContextMenu at={headingMenu.at} onClose={() => setHeadingMenu(undefined)} items={[
                { key: "freeze", label: t("Freeze Column"), icon: <IIcon glyph={GLYPH.locked} />, onClick: () => setFrozen(headingMenu.index) },
                { key: "reset", label: t("Reset Freeze Column"), icon: <IIcon glyph={GLYPH.reset} />, onClick: () => setFrozen(-1) },
            ]} />}
        </div>
    )
}

const RecordGrid = (props: RecordGridProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordGrid}
        props={props}
    />
}

RecordGrid.key = KEY;
RecordGrid.Default = DefaultRecordGrid;

export default RecordGrid;

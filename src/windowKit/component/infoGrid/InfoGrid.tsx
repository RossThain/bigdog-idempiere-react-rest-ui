import './infoGrid.css'
import {useEffect, useId, useRef, type ComponentProps} from "react";
import ITable from "../../../components/table/ITable";
import ITableHeaderCell from "../../../components/table/ITableHeaderCell";
import ITableRow from "../../../components/table/ITableRow";
import ITableCell from "../../../components/table/ITableCell";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IRadio from "../../../components/radio/IRadio";
import type {InfoColumn, ModelRecord} from "../../../rest/types";
import GridCell from "../gridCell/GridCell";
import RecordGridEmpty from "../recordGridEmpty/RecordGridEmpty";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "infoGrid" as const;

export interface InfoGridProps extends ComponentProps<"div"> {
    columns: InfoColumn[];
    // Undefined until the first search.
    records?: ModelRecord[];
    row: number;
    loading: boolean;
    locale?: string;
    onRowSelect: (row: number) => void;
    // A double click: zoom to the row's record.
    onRowOpen?: (row: number) => void;
    // The column the results sort by, and which way.
    sortColumn?: string;
    descending?: boolean;
    onSortBy?: (columnName: string) => void;
    // A radio button first on each row, as an info window's where one record is picked.
    showRadio?: boolean;
    // Given where several results can be chosen: a check box column, the ticked rows' places.
    checkedRows?: number[];
    onCheckedRowsChange?: (rows: number[]) => void;
}

// An info window's results, as ZK's InfoWindow grid: its displayed columns, sortable once searched,
// the selected row marked, by a radio button too where asked (`showRadio`). Where several can be chosen (`onCheckedRowsChange`), as ZK's multiple
// selection listbox: a check box there instead, which ticks or unticks it, and one in the heading
// that ticks every row shown, or unticks them all when they all are. Clicking a row ticks it alone;
// the ticked rows are the selected ones.
const DefaultInfoGrid = ({ className, columns, records, row, loading, locale, onRowSelect, onRowOpen, sortColumn, descending, onSortBy,
                             showRadio = false, checkedRows = [], onCheckedRowsChange, ...rest }: InfoGridProps) => {
    const checking = onCheckedRowsChange !== undefined;
    const group = useId();
    const count = records?.length ?? 0;
    const allChecked = count > 0 && checkedRows.length === count;
    const toggle = (index: number) => onCheckedRowsChange?.(checkedRows.includes(index)
        ? checkedRows.filter((checked) => checked !== index) : [...checkedRows, index]);
    const select = (index: number) => {
        onRowSelect(index);
        onCheckedRowsChange?.([index]);
    };

    // On a small screen the criteria can leave the results below what shows: once found, they are
    // scrolled to. Where they show already, nothing moves.
    const grid = useRef<HTMLDivElement>(null);
    useEffect(() => { if(records) grid.current?.scrollIntoView({ block: "nearest" }); }, [records]);

    return <div {...rest} ref={grid} className={"infoGrid" + (loading ? " loading" : "") + (className ? " " + className : "")}>
        <ITable>
            <thead>
                <tr>
                    {(checking || showRadio) && <ITableHeaderCell className="infoGrid-check">
                        {checking &&
                            <ICheckBox isChecked={allChecked} disabled={count === 0} aria-label={t("Select all")}
                                       onCheckChanged={() => onCheckedRowsChange(allChecked ? [] : records!.map((_, index) => index))} />}
                    </ITableHeaderCell>}
                    {columns.map((column) =>
                        <ITableHeaderCell key={column.id} title={column.description}
                                          sort={sortColumn !== column.columnName ? undefined
                                              : descending ? ITableHeaderCell.sort.Descending : ITableHeaderCell.sort.Ascending}
                                          onSort={onSortBy && (() => onSortBy(column.columnName))}>
                            {column.name}
                        </ITableHeaderCell>)}
                </tr>
            </thead>
            <tbody>
                {records?.map((record, index) =>
                    <ITableRow key={record.id} selected={checking ? checkedRows.includes(index) : index === row}
                               onClick={() => select(index)}
                               onDoubleClick={() => onRowOpen?.(index)}
                               // A double click opens the row; it shouldn't also select its text.
                               onMouseDown={(event) => { if(event.detail > 1) event.preventDefault(); }}>
                        {(checking || showRadio) && <ITableCell className="infoGrid-check" cellAlign={ITableCell.align.Center}
                                    onClick={(event) => event.stopPropagation()}>
                            {checking
                                ? <ICheckBox isChecked={checkedRows.includes(index)} aria-label={t("Select")}
                                             onCheckChanged={() => toggle(index)} />
                                : <IRadio name={group} isSelected={index === row} aria-label={t("Select")} onSelect={() => select(index)} />}
                        </ITableCell>}
                        {columns.map((column) => <GridCell key={column.id} field={column} record={record} locale={locale} />)}
                    </ITableRow>)}
            </tbody>
        </ITable>
        {!loading && (!records || records.length === 0) &&
            <RecordGridEmpty>{records ? t("No records match.") : t("Fill in what to search by, then Search.")}</RecordGridEmpty>}
    </div>;
}

const InfoGrid = (props: InfoGridProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultInfoGrid}
        props={props}
    />
}

InfoGrid.key = KEY;
InfoGrid.Default = DefaultInfoGrid;

export default InfoGrid;

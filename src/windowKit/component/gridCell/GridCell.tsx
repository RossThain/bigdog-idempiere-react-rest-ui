import type {CSSProperties} from "react";
import ITableCell from "../../../components/table/ITableCell";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import type {FieldDefinition, ModelRecord} from "../../../rest/types";
import {formatValue, valueKind} from "../../domain/fieldValue";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "gridCell" as const;

export interface GridCellProps {
    field: FieldDefinition;
    record: ModelRecord;
    locale?: string;
    // For its place in the grid: frozen.
    className?: string;
    style?: CSSProperties;
}

// One field of one record in the grid: a check box for a yes/no, a number aligned right, else text.
const DefaultGridCell = ({ field, record, locale, className, style }: GridCellProps) => {
    const value = record.values[field.columnName];
    const kind = valueKind(field.displayType);
    if(kind === "yesNo") {
        return <ITableCell className={className} style={style} cellAlign={ITableCell.align.Center}>
            <ICheckBox isChecked={value === true} disabled aria-label={field.name} />
        </ITableCell>;
    }
    const text = formatValue(field, value, locale);
    return <ITableCell className={className} style={style} cellAlign={kind === "number" ? ITableCell.align.End : undefined} title={text}>{text}</ITableCell>;
}

const GridCell = (props: GridCellProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultGridCell}
        props={props}
    />
}

GridCell.key = KEY;
GridCell.Default = DefaultGridCell;

export default GridCell;

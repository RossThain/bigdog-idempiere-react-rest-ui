import './iTable.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTableCell" as const;

const ALIGN = {
    Start: "start",
    End: "end",
    Center: "center",
} as const;

export type ITableCellAlign = typeof ALIGN[keyof typeof ALIGN];

// One cell. Numbers align to the end, check boxes to the centre.
export interface ITableCellProps extends ComponentProps<"td"> {
    cellAlign?: ITableCellAlign;
}

const DefaultITableCell = ({ className, cellAlign, children, ...rest }: ITableCellProps) => {
    const appliedClass = KEY + (cellAlign && cellAlign !== ALIGN.Start ? " " + cellAlign : "") + (className ? " " + className : "");
    return (
        <td {...rest} className={appliedClass}>
            {children}
        </td>
    )
}

const ITableCell = (props: ITableCellProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITableCell}
        props={props}
    />
}

ITableCell.key = KEY;
ITableCell.Default = DefaultITableCell;
ITableCell.align = ALIGN;

export default ITableCell;

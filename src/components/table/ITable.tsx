import './iTable.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTable" as const;

// A table of rows, as ZK's grid: a header row of ITableHeaderCells in a <thead>, then ITableRows of
// ITableCells in a <tbody>, written by the caller. The header stays in view while the body scrolls,
// when the table is inside a scrolling box.
export interface ITableProps extends ComponentProps<"table"> {}

const DefaultITable = ({ className, children, ...rest }: ITableProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <table {...rest} className={appliedClass}>
            {children}
        </table>
    )
}

const ITable = (props: ITableProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITable}
        props={props}
    />
}

ITable.key = KEY;
ITable.Default = DefaultITable;

export default ITable;

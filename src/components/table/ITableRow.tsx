import './iTable.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTableRow" as const;

// A row of ITableCells. `selected` marks the current row.
export interface ITableRowProps extends ComponentProps<"tr"> {
    selected?: boolean;
}

const DefaultITableRow = ({ className, selected, children, ...rest }: ITableRowProps) => {
    const appliedClass = KEY + (selected ? " selected" : "") + (className ? " " + className : "");
    return (
        <tr aria-selected={selected} {...rest} className={appliedClass}>
            {children}
        </tr>
    )
}

const ITableRow = (props: ITableRowProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITableRow}
        props={props}
    />
}

ITableRow.key = KEY;
ITableRow.Default = DefaultITableRow;

export default ITableRow;

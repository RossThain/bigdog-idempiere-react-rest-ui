import './iTable.css'
import {useRef, type ComponentProps, type PointerEvent} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTableHeaderCell" as const;

const SORT = {
    Ascending: "ascending",
    Descending: "descending",
} as const;

// A column can't be dragged narrower, in px, so its edge can still be caught.
const MIN_WIDTH = 20;

export type ITableSort = typeof SORT[keyof typeof SORT];

// A column heading. With `onSort` it is a button that asks to sort by the column; `sort` shows the
// order it is sorted in now.
export interface ITableHeaderCellProps extends ComponentProps<"th"> {
    sort?: ITableSort;
    onSort?: () => void;
    // The right edge can be dragged to change the width: told it as it changes, then `done` when let go.
    onResize?: (width: number, done: boolean) => void;
}

const DefaultITableHeaderCell = ({ className, sort, onSort, onResize, children, ...rest }: ITableHeaderCellProps) => {
    const appliedClass = KEY + (sort ? " sorted " + sort : "") + (className ? " " + className : "");
    // Where the drag started, and how wide the column was.
    const start = useRef<{ x: number; width: number; moved: boolean }>(undefined);
    const resize = (event: PointerEvent<HTMLSpanElement>, done: boolean) => {
        const from = start.current;
        if(!from) return;
        if(done) start.current = undefined;
        else from.moved ||= event.clientX !== from.x;
        // A press without a move changes nothing.
        if(from.moved) onResize?.(Math.max(MIN_WIDTH, Math.round(from.width + event.clientX - from.x)), done);
    };
    return (
        <th scope="col" aria-sort={sort} {...rest} className={appliedClass}>
            {onSort
                ? <button type="button" className="iTableHeaderCell-sort" onClick={onSort}>{children}</button>
                : children}
            {onResize &&
                <span className="iTableHeaderCell-resize" aria-hidden
                      onPointerDown={(event) => {
                          event.preventDefault();
                          event.currentTarget.setPointerCapture(event.pointerId);
                          start.current = { x: event.clientX, width: event.currentTarget.parentElement!.offsetWidth, moved: false };
                      }}
                      onPointerMove={(event) => resize(event, false)}
                      onPointerUp={(event) => resize(event, true)}
                      onPointerCancel={(event) => resize(event, true)} />}
        </th>
    )
}

const ITableHeaderCell = (props: ITableHeaderCellProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITableHeaderCell}
        props={props}
    />
}

ITableHeaderCell.key = KEY;
ITableHeaderCell.Default = DefaultITableHeaderCell;
ITableHeaderCell.sort = SORT;

export default ITableHeaderCell;

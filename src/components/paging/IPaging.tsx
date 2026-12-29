import './iPaging.css'
import {useState, type ComponentProps, type KeyboardEvent} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";
import IToolbarButton from "../toolbar/IToolbarButton";
import IInput from "../input/IInput";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";
import {t} from "../../registry/translate";

const KEY = "iPaging" as const;

// Moves between pages, as ZK's paging bar: first, previous, the page number (type one and press Enter
// to go to it) "/ pages", next, last. Pages count from 0, shown from 1. Where the number of pages
// isn't known (`pageCount` left out), `hasNextPage` says whether Next can go on, and Last is off.
// With `pageSize` and `rowCount` (rows on this page), the rows shown are on the right, as ZK's
// "[ 1 - 25 / 142 ]", the total only when `total` is known.
export interface IPagingProps extends ComponentProps<"div"> {
    pageNo: number;
    pageCount?: number;
    hasNextPage?: boolean;
    pageSize?: number;
    rowCount?: number;
    total?: number;
    onPageChange: (pageNo: number) => void;
}

const DefaultIPaging = ({ className, pageNo, pageCount, hasNextPage = false, pageSize, rowCount, total, onPageChange,
                            ...rest }: IPagingProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    const last = pageCount !== undefined ? Math.max(pageCount - 1, 0) : undefined;
    const canGoOn = last !== undefined ? pageNo < last : hasNextPage;
    // What is typed in the page box, until Enter; the page shown otherwise.
    const [ typed, setTyped ] = useState<string>();
    const goToTyped = (event: KeyboardEvent<HTMLInputElement>) => {
        if(event.key !== "Enter" || typed === undefined) return;
        const wanted = Number.parseInt(typed, 10) - 1;
        setTyped(undefined);
        if(Number.isNaN(wanted)) return;
        const to = Math.max(0, last !== undefined ? Math.min(wanted, last) : wanted);
        if(to !== pageNo) onPageChange(to);
    };
    const first = pageSize !== undefined ? pageNo * pageSize + 1 : undefined;

    return (
        <div {...rest} className={appliedClass}>
            <IToolbarButton title={t("First page")} disabled={pageNo <= 0} onClick={() => onPageChange(0)}>
                <IIcon glyph={GLYPH.angleDoubleLeft} />
            </IToolbarButton>
            <IToolbarButton title={t("Previous page")} disabled={pageNo <= 0} onClick={() => onPageChange(pageNo - 1)}>
                <IIcon glyph={GLYPH.arrowLeft} />
            </IToolbarButton>
            <IInput className="iPaging-input" aria-label={t("Page")} inputMode="numeric" value={typed ?? String(pageNo + 1)}
                    onInputChange={setTyped} onKeyDown={goToTyped} onBlur={() => setTyped(undefined)} />
            {pageCount !== undefined && <span className="iPaging-count">/ {Math.max(pageCount, 1)}</span>}
            <IToolbarButton title={t("Next page")} disabled={!canGoOn} onClick={() => onPageChange(pageNo + 1)}>
                <IIcon glyph={GLYPH.arrowRight} />
            </IToolbarButton>
            <IToolbarButton title={t("Last page")} disabled={last === undefined || pageNo >= last}
                            onClick={() => last !== undefined && onPageChange(last)}>
                <IIcon glyph={GLYPH.angleDoubleRight} />
            </IToolbarButton>
            {first !== undefined && rowCount !== undefined && rowCount > 0 &&
                <span className="iPaging-rows">
                    [ {first} - {first + rowCount - 1}{total !== undefined ? ` / ${total}` : ""} ]
                </span>}
        </div>
    )
}

const IPaging = (props: IPagingProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIPaging}
        props={props}
    />
}

IPaging.key = KEY;
IPaging.Default = DefaultIPaging;

export default IPaging;

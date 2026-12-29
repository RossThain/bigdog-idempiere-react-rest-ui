import './quickForm.css'
import {useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent} from "react";
import {flushSync} from "react-dom";
import IOverlay from "../../../components/overlay/IOverlay";
import IButton from "../../../components/button/IButton";
import IDialog from "../../../components/dialog/IDialog";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IIcon from "../../../components/icon/IIcon";
import IPaging from "../../../components/paging/IPaging";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import type {TabDefinition} from "../../../rest/types";
import type {TabRecords} from "../../../windowKit/domain/tabRecords";
import RecordGrid, {type RecordGridEditing} from "../../../windowKit/component/recordGrid/RecordGrid";
import WindowStatusLine from "../../../windowKit/component/windowStatusLine/WindowStatusLine";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "quickForm" as const;

// What moves off the row saves it first, and resolves false when it stayed, the save refused.
type Move = Promise<boolean>;

export interface QuickFormProps {
    // The tab with only its quick form fields (quickFormTab).
    tab: TabDefinition;
    records: TabRecords;
    editing: RecordGridEditing;
    locale?: string;
    message?: { text: string; error: boolean };
    // A save, delete or new record is running.
    busy: boolean;
    canNew: boolean;
    canDelete: boolean;
    // To the row below or above; below the last is a new one.
    onStep: (by: 1 | -1) => Move;
    onRowSelect: (row: number) => Move;
    onNew: () => Move;
    onSave: () => Move;
    onIgnore: () => void;
    onDelete: () => void;
    onRefresh: () => Move;
    onSortBy: (columnName: string) => Move;
    onUnSort: () => Move;
    onPageChange: (pageNo: number) => Move;
    onCheckedRowsChange: (rows: number[]) => void;
    // Opens Customize for its columns.
    onCustomize: () => void;
    onColumnResize: (fieldId: number, width: number) => void;
    // OK: saves and closes. Cancel: closes, asking first about changes.
    onOk: () => Move;
    onCancel: () => void;
}

const EDITOR = "input:not([readonly]):not(:disabled):not([type=hidden]):not([tabindex='-1']), textarea:not([readonly]):not(:disabled), select:not(:disabled)";
// A search field whose info window is open.
const INFO_OPEN = "[data-info-open]";
// The grid's check box and indicator columns come before its fields.
const FIRST_CELL = 2;
// How long a move waits for a search field to find what was typed in it.
const FIND_TIMEOUT = 10_000;

// The caret can't go further that way, or the whole text is selected: the arrow leaves the cell.
const atEdge = (target: EventTarget, by: 1 | -1): boolean => {
    if(!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) || target.selectionStart === null) return true;
    const { selectionStart: start, selectionEnd: end, value } = target;
    if(start === 0 && end === value.length) return true;
    return start === end && start === (by < 0 ? 0 : value.length);
}

// ZK's Quick Form (WQuickForm): a tab's records entered one after another from the keyboard. The
// current row is always being edited; Enter or Down saves it and goes to the next, a new one after
// the last; Up goes back; Left and Right change cell.
const DefaultQuickForm = (props: QuickFormProps) => {
    const { tab, records, editing, locale, message, busy, canNew, canDelete, onDelete, onCheckedRowsChange } = props;
    const grid = useRef<HTMLDivElement>(null);
    // The props of the last render: a move waits for the cell's own change to be taken in first.
    const latest = useRef(props);
    useLayoutEffect(() => { latest.current = props; });
    const moving = useRef(false);
    // The cell last focused, and the one to focus: the first on opening, then once a move is done.
    const cell = useRef(FIRST_CELL);
    const [ focus, setFocus ] = useState({ cell: FIRST_CELL });

    const focusCell = (from: number, by: 1 | -1 = 1): boolean => {
        const row = grid.current?.querySelector<HTMLTableRowElement>("tr.recordGrid-new, tr.recordGrid-editing");
        for(let index = from; row && index >= FIRST_CELL && index < row.cells.length; index += by) {
            const editor = row.cells[index].querySelector<HTMLInputElement>(EDITOR);
            if(!editor) continue;
            editor.focus();
            if(editor.type !== "checkbox") editor.select?.();
            return true;
        }
        return false;
    };
    useEffect(() => {
        if(!focusCell(focus.cell)) focusCell(focus.cell, -1);
    }, [focus]);
    // Choosing in a search field's info window leaves the focus nowhere: back to the cell.
    useEffect(() => {
        if(!busy && document.activeElement === document.body && !grid.current?.querySelector(INFO_OPEN)) focusCell(cell.current);
    });

    // Leaves the cell, so its editor sets what was typed, and waits while a search field looks it up.
    // False when that needs the user first: nothing found, or several to choose from.
    const settle = async (): Promise<boolean> => {
        // What the key itself set in the editor, then what leaving it sets.
        flushSync(() => undefined);
        const active = document.activeElement;
        if(active instanceof HTMLElement && grid.current?.contains(active)) flushSync(() => active.blur());
        const until = Date.now() + FIND_TIMEOUT;
        while(grid.current?.querySelector("[aria-busy=true]") && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 30));
        return !grid.current?.querySelector(`[aria-busy=true], [data-unresolved], ${INFO_OPEN}`);
    };
    const move = async (action: (now: QuickFormProps) => Move, to = FIRST_CELL) => {
        if(moving.current) return;
        moving.current = true;
        const from = cell.current;
        try {
            if(!await settle()) return;
            const moved = await action(latest.current);
            setFocus({ cell: moved ? to : from });
        } finally {
            moving.current = false;
        }
    };

    // With no records, it starts on a new one, once for each time the tab is read.
    const startedFor = useRef<TabRecords["page"]>(null);
    const empty = records.page !== null && records.page.records.length === 0 && !records.loading && !editing.isNew;
    useEffect(() => {
        if(!empty || busy || !canNew || startedFor.current === records.page) return;
        startedFor.current = records.page;
        latest.current.onNew().then(() => setFocus({ cell: FIRST_CELL }));
    }, [empty, busy, canNew, records.page]);

    const save = () => move((now) => now.onSave());
    const ignore = () => {
        startedFor.current = null;
        latest.current.onIgnore();
        setFocus({ cell: FIRST_CELL });
    };
    const refresh = () => move((now) => now.onRefresh());
    const unSort = () => move((now) => now.onUnSort());
    const ok = () => move((now) => now.onOk());
    const remove = () => { if(canDelete) onDelete(); };
    // Its cell is left first, so a number just typed counts as a change to ask about.
    const cancel = () => {
        const active = document.activeElement;
        if(active instanceof HTMLElement) flushSync(() => active.blur());
        latest.current.onCancel();
    };

    const customize = () => latest.current.onCustomize();
    const altKeys: Record<string, () => void> = { KeyS: save, KeyD: remove, KeyZ: ignore, KeyE: refresh, KeyR: unSort, KeyK: ok, KeyX: cancel, KeyL: customize };
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        // An info window opened from a cell has the keys until it closes, though the focus may still be
        // in the cell. It listens for Escape on the document.
        const infoOpen = !!grid.current?.querySelector(INFO_OPEN);
        if(infoOpen && event.key === "Escape") return;
        // The window under it has keys of its own.
        event.stopPropagation();
        const target = event.target as HTMLElement;
        if(event.defaultPrevented || infoOpen) return;
        if(event.ctrlKey || event.metaKey || event.shiftKey) return;
        const act = (action: () => void) => {
            event.preventDefault();
            // Before a move ends, its keys would act on the row being left.
            if(!busy && !moving.current) action();
        };
        if(event.altKey) {
            if(altKeys[event.code]) act(altKeys[event.code]);
            return;
        }
        if(event.key === "Escape") return act(cancel);
        const at = target.closest("td")?.cellIndex;
        if(at === undefined || !grid.current?.contains(target) || target instanceof HTMLButtonElement) return;
        // The browser's date and time picker uses the arrows itself.
        const ownArrows = target instanceof HTMLInputElement && target.type === "datetime-local";
        switch(event.key) {
            case "Enter": return act(() => move((now) => now.onStep(1)));
            case "ArrowDown": if(!ownArrows) act(() => move((now) => now.onStep(1), at)); return;
            case "ArrowUp": if(!ownArrows) act(() => move((now) => now.onStep(-1), at)); return;
            case "ArrowLeft": if(!ownArrows && atEdge(target, -1)) act(() => focusCell(at - 1, -1)); return;
            case "ArrowRight": if(!ownArrows && atEdge(target, 1)) act(() => focusCell(at + 1)); return;
        }
    };

    const button = (title: string, glyph: Glyph, onClick?: () => void) =>
        <IDialogButton buttonType={IButton.type.Muted} title={title} aria-label={title} disabled={busy || !onClick} onClick={onClick}>
            <IIcon glyph={glyph} />
        </IDialogButton>;
    const { page } = records;
    return (
        <IOverlay>
            <IDialog fillsPhone role="dialog" aria-label={t("Quick Form")} className={KEY} data-own-enter onKeyDown={onKeyDown}
                     // Pressing where nothing takes the focus leaves it in the cell, for the keys to go on.
                     onMouseDown={(event) => {
                         const target = event.target as HTMLElement;
                         if(event.currentTarget.contains(target) && !target.closest("input, textarea, select, button, label")) event.preventDefault();
                     }}>
                <IDialogHeading>{tab.name}</IDialogHeading>
                <div ref={grid} className={KEY + "-grid"} inert={busy}
                     onFocus={(event) => {
                         // React also passes on the focus of an info window opened from a cell.
                         if(!event.currentTarget.contains(event.target)) return;
                         const at = event.target.closest("td")?.cellIndex;
                         if(at !== undefined && at >= FIRST_CELL) cell.current = at;
                     }}>
                    <RecordGrid tab={tab} records={records} locale={locale} editing={editing} editCurrent
                                onRowSelect={(row, at) => { move((now) => now.onRowSelect(row), at); }}
                                onSortBy={(column) => { move((now) => now.onSortBy(column)); }}
                                onCheckedRowsChange={onCheckedRowsChange} onColumnResize={props.onColumnResize} />
                </div>
                <div className={KEY + "-status"}>
                    <WindowStatusLine message={message?.text} error={message?.error} messageKey={message} />
                    {page && page.pageCount > 1 &&
                        <IPaging pageNo={page.pageNo} pageCount={page.pageCount}
                                 onPageChange={(pageNo) => { move((now) => now.onPageChange(pageNo)); }} />}
                </div>
                <IDialogFooter>
                    <IConfirmPanel okLabel={`${t("Save and Close")} (Alt+K)`} okDisabled={busy} onOk={ok}
                                   cancelLabel={`${t("Close quick form")} (Alt+X)`} onCancel={cancel}>
                        {button("ReQuery all record (Alt+E)", GLYPH.refresh, refresh)}
                        {button("Save changes (Alt+S)", GLYPH.save, save)}
                        {button("Delete selected or current record (Alt+D)", GLYPH.minus, canDelete ? remove : undefined)}
                        {button("Ignore changes (Alt+Z)", GLYPH.undo, ignore)}
                        {button("Customize grid (Alt+L)", GLYPH.customize, customize)}
                        {button("Restore sorting to natural order (Alt+R)", GLYPH.unSort, unSort)}
                    </IConfirmPanel>
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const QuickForm = (props: QuickFormProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultQuickForm}
        props={props}
    />
}

QuickForm.key = KEY;
QuickForm.Default = DefaultQuickForm;

export default QuickForm;

import './infoLookupDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IDialogMaximizeButton from "../../../components/dialog/IDialogMaximizeButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IPaging from "../../../components/paging/IPaging";
import useEnv from "../../../env/useEnv";
import {contextString, CTX} from "../../../env/context";
import {toLocale} from "../../domain/fieldValue";
import {lookupId as toId} from "../../../rest/raw";
import {INFO_PAGE_SIZE} from "../../../rest/info";
import useInfo from "../../domain/useInfo";
import useInfoNewRecord from "../../domain/useInfoNewRecord";
import useInfoExport from "../../domain/useInfoExport";
import {criteriaResolver, shownCriteria} from "../../domain/infoCriteria";
import type {VariableResolver} from "../../domain/logicEvaluator";
import type {GeneralSearch} from "../../../rest/generalInfo";
import type {InfoStart} from "../../domain/infoStart";
import InfoCriteria from "../infoCriteria/InfoCriteria";
import PriceHistoryDialog from "../priceHistoryDialog/PriceHistoryDialog";
import {historyKind} from "../../domain/priceHistory";
import InfoFooter from "../infoFooter/InfoFooter";
import InfoGrid from "../infoGrid/InfoGrid";
import InfoStatusBar from "../infoStatusBar/InfoStatusBar";
import WindowLoading from "../windowLoading/WindowLoading";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "infoLookupDialog" as const;

export interface InfoLookupDialogProps {
    // AD_InfoWindow_ID: the info window to search. Not given for a table that has none.
    infoWindowId?: number;
    // What to search then: ZK's general search.
    general?: GeneralSearch;
    // The column of a result that holds the record's key, the field's key column (C_BPartner_ID).
    keyColumn: string;
    // What was typed in the field: searched when the dialog opens.
    text: string;
    // The field's display columns, which text with the identifier separator is split over.
    displayColumns: string[];
    // The record the field is on, for the criteria's logic.
    resolve?: VariableResolver;
    // What the field's search already found with `text` (`startInfo`), so it isn't searched again.
    started?: InfoStart;
    // Why the last choice wasn't taken, such as the field's validation rule refusing it.
    error?: string;
    // OK: the keys of the rows ticked, in the order they were ticked; a double click: its row's.
    onChoose: (ids: number[]) => void;
    onCancel: () => void;
}

// A search field's info window, as ZK's WSearchEditor opens it: over everything, the criteria
// filled from what was typed, the records found, and OK to take the selected one into the field.
// Cancel (or Escape, or the close button) leaves the field as it was. The title bar's other button
// maximises it, as ZK's.
const DefaultInfoLookupDialog = ({ infoWindowId, general, keyColumn, text, displayColumns, resolve, started, error, onChoose,
                                     onCancel }: InfoLookupDialogProps) => {
    const context = useEnv((state) => state.context);
    const model = useInfo(infoWindowId, context, { resolve, queryValue: { text, displayColumns }, general }, started);
    const locale = toLocale(contextString(context, CTX.language));
    const { definition, page } = model;
    const xlsx = useInfoExport(definition, model.query);
    const newRecord = useInfoNewRecord(definition, { isSOTrx: resolve?.("IsSOTrx") === "Y", resolve, locale, onSaved: () => model.search() });
    const [ maximized, setMaximized ] = useState(false);
    const history = definition && historyKind(definition.tableId);
    // What ZK's History shows: the selected record's prices.
    const [ historyOf, setHistoryOf ] = useState<number>();

    const cancel = useRef(onCancel);
    // The price history or quick entry is open over it: Escape is that one's.
    const covered = useRef(false);
    useEffect(() => {
        cancel.current = onCancel;
        covered.current = historyOf !== undefined || newRecord.dialog !== undefined;
    });
    useEffect(() => {
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if(event.key !== "Escape" || event.defaultPrevented || covered.current) return;
            event.preventDefault();
            cancel.current();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);

    // The first criterion takes the focus, so Enter searches straight away, by nothing for every
    // record; closed, it goes back to where it was.
    const body = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const before = document.activeElement;
        return () => { if(before instanceof HTMLElement) before.focus(); };
    }, []);
    useEffect(() => {
        if(definition) body.current?.querySelector("input")?.focus();
    }, [definition]);

    const keyOf = (row: number): number | undefined => {
        const value = page?.records[row]?.values[keyColumn];
        const id = typeof value === "object" && value !== null ? value.id : value;
        return typeof id === "number" ? id : undefined;
    };
    const choose = (rows: number[]) => {
        const ids = rows.flatMap((row) => { const id = keyOf(row); return id === undefined ? [] : [id]; });
        if(ids.length > 0) onChoose(ids);
    };
    // The window behind has its own keys (Alt+S saves); they mustn't act through the dialog.
    // Stopped here, so Escape is taken here too: the document's listener only gets it with the focus outside.
    const onDialogKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        onCancel();
    };

    // The search is multi-select, as ZK's: OK takes every row ticked, the first ticked first.
    const rowCount = page?.records.length ?? 0;
    // How many rows the search found: `/infos` gives no count, so known only on its last page.
    const found = page?.total ?? (page && !page.hasNextPage ? (page.pageNo - 1) * INFO_PAGE_SIZE + page.records.length : undefined);
    // The last ticked, as ZK's selected row.
    const selected = model.checkedRows.length > 0 ? keyOf(model.checkedRows[model.checkedRows.length - 1]) : undefined;
    const canChoose = model.checkedRows.some((row) => keyOf(row) !== undefined);
    const resolveCriteria = criteriaResolver(model.values, context, resolve);

    return (
        <IOverlay>
            <IDialog fillsPhone maximized={maximized} className="infoLookupDialog" role="dialog"
                     aria-label={definition?.name} onKeyDown={onDialogKeyDown}>
                <IDialogHeading tools={<>
                    <IDialogMaximizeButton maximized={maximized} onMaximizedChange={setMaximized} />
                    <IDialogHeadingButton title={t("Close")} onClick={onCancel}><IIcon glyph={GLYPH.times} /></IDialogHeadingButton>
                </>}>{definition?.name ?? t("Info")}</IDialogHeading>
                <div ref={body} className="infoLookupDialog-body">
                    {model.loadError ? <IErrorMessage>{model.loadError}</IErrorMessage>
                        : !definition ? <WindowLoading />
                        : <>
                            <InfoCriteria criteria={shownCriteria(definition.criteria, resolveCriteria)} values={model.values}
                                          locale={locale} resolve={resolveCriteria}
                                          missing={model.missing.map((column) => column.columnName)}
                                          onValueChange={model.setValue} onSearch={() => model.search()} />
                            {model.missing.length > 0 &&
                                <IErrorMessage>{t("Fill mandatory fields:")} {model.missing.map((column) => column.name).join(", ")}</IErrorMessage>}
                            {model.searchError && <IErrorMessage>{model.searchError}</IErrorMessage>}
                            <InfoGrid className="infoLookupDialog-results" columns={definition.columns} records={page?.records}
                                      row={model.row} loading={model.searching} locale={locale}
                                      onRowSelect={model.selectRow} onRowOpen={(row) => choose([row])}
                                      checkedRows={model.checkedRows} onCheckedRowsChange={model.setCheckedRows}
                                      sortColumn={model.query?.sortColumn} descending={model.query?.descending}
                                      onSortBy={page ? model.sortBy : undefined} />
                            {/* As ZK's: its own row under the results. `/infos` gives no count, so its
                                pages and the total are known only once the last page is reached. */}
                            {page && page.records.length > 0 &&
                                <IPaging className="infoLookupDialog-paging" pageNo={page.pageNo - 1}
                                         pageCount={found === undefined ? undefined : Math.max(1, Math.ceil(found / INFO_PAGE_SIZE))}
                                         hasNextPage={page.hasNextPage} pageSize={INFO_PAGE_SIZE}
                                         rowCount={page.records.length}
                                         total={found}
                                         onPageChange={(pageNo) => model.goToPage(pageNo + 1)} />}
                            {xlsx.error && <IErrorMessage>{xlsx.error}</IErrorMessage>}
                            {error && <IErrorMessage>{error}</IErrorMessage>}
                        </>}
                </div>
                <InfoFooter className="infoLookupDialog-footer" disabled={!definition || model.searching}
                            onSearch={() => model.search()} onReset={model.reset} onNew={newRecord.onNew}
                            onHistory={history && (() => setHistoryOf(selected))} historyDisabled={selected === undefined}
                            selection={{
                                rowCount,
                                checkedCount: model.checkedRows.length,
                                onSelectAll: () => model.setCheckedRows(page!.records.map((_, index) => index)),
                                onDeselectAll: () => model.setCheckedRows([]),
                            }}
                            onExport={xlsx.allowed ? xlsx.run : undefined} exportDisabled={rowCount === 0 || xlsx.exporting}
                            okDisabled={!canChoose} onOk={() => choose(model.checkedRows)} onCancel={onCancel} />
                {page && <InfoStatusBar className="infoLookupDialog-status" selectedCount={model.checkedRows.length}
                                        rowCount={found} />}
            </IDialog>
            {newRecord.dialog}
            {history && historyOf !== undefined &&
                <PriceHistoryDialog subject={{ kind: history, id: historyOf }} warehouseId={toId(model.values.M_Warehouse_ID)} locale={locale}
                                    onClose={() => setHistoryOf(undefined)} />}
        </IOverlay>
    )
}

const InfoLookupDialog = (props: InfoLookupDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultInfoLookupDialog}
        props={props}
    />
}

InfoLookupDialog.key = KEY;
InfoLookupDialog.Default = DefaultInfoLookupDialog;

export default InfoLookupDialog;

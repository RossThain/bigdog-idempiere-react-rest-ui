import './infoPage.css'
import {useState} from "react";
import {useTabHelp} from "../../../registry/help";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {useCloseTab, type OpenerProps} from "../../../registry/openers";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IPaging from "../../../components/paging/IPaging";
import useEnv from "../../../env/useEnv";
import {contextString, CTX} from "../../../env/context";
import {toLocale} from "../../../windowKit/domain/fieldValue";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import useZoom from "../../../windowKit/domain/useZoom";
import useInfo from "../../../windowKit/domain/useInfo";
import useInfoMultiple from "../../../windowKit/domain/useInfoMultiple";
import useInfoExport from "../../../windowKit/domain/useInfoExport";
import useInfoNewRecord from "../../../windowKit/domain/useInfoNewRecord";
import {INFO_PAGE_SIZE} from "../../../rest/info";
import {criteriaResolver, shownCriteria} from "../../../windowKit/domain/infoCriteria";
import InfoCriteria from "../../../windowKit/component/infoCriteria/InfoCriteria";
import InfoFooter from "../../../windowKit/component/infoFooter/InfoFooter";
import InfoStatusBar from "../../../windowKit/component/infoStatusBar/InfoStatusBar";
import InfoGrid from "../../../windowKit/component/infoGrid/InfoGrid";
import {t} from "../../../registry/translate";

const KEY = "infoPage" as const;

// What an info window menu entry opens: what every opener gets.
export interface InfoPageProps extends OpenerProps {}

// An info window, as ZK's InfoWindow: its criteria, the records found, a page at a time, and the
// buttons under them. Zoom (or a double click) opens a result's record in its window. Where it has a process
// the role may run, several results can be selected; Zoom is then for one selected alone.
const DefaultInfoPage = ({ entry, onClose }: InfoPageProps) => {
    const context = useEnv((state) => state.context);
    const model = useInfo(entry.targetId, context);
    const multiple = useInfoMultiple(entry.targetId);
    const locale = toLocale(contextString(context, CTX.language));
    const zoomTo = useZoom();
    const [ zoomError, setZoomError ] = useState<string>();
    const closeTab = useCloseTab();

    const { definition, page } = model;
    const newRecord = useInfoNewRecord(definition, { isSOTrx: true, locale, onSaved: () => model.search() });
    const xlsx = useInfoExport(definition, model.query);
    useTabHelp("info", definition);
    if(model.loadError) return <div className="infoPage"><IErrorMessage>{model.loadError}</IErrorMessage></div>;
    if(!definition || multiple === undefined) return <div className="infoPage"><WindowLoading /></div>;

    const resolve = criteriaResolver(model.values, context);
    const zoom = (row: number) => {
        const record = page?.records[row];
        if(!record) return;
        setZoomError(undefined);
        const id = (keyColumn: string) => {
            const value = record.values[keyColumn];
            const key = typeof value === "object" && value !== null ? value.id : value;
            return typeof key === "number" ? key : undefined;
        };
        // A record that says it is a purchase opens the table's purchase window, as in ZK.
        const isSOTrx = record.values.IsSOTrx === false ? false : entry.isSOTrx;
        zoomTo({ tableId: definition.tableId, recordId: id, isSOTrx })
            .then((opened) => { if(!opened) setZoomError("This record has no window to open it in."); })
            .catch((error: unknown) => setZoomError(String(error)));
    };

    const selected = multiple ? model.checkedRows : model.row < 0 ? [] : [model.row];
    const rowCount = page?.records.length ?? 0;
    // How many rows the search found: `/infos` gives no count, so known only on its last page.
    const found = page?.total ?? (page && !page.hasNextPage ? (page.pageNo - 1) * INFO_PAGE_SIZE + rowCount : undefined);

    return (
        <div className="infoPage">
            <InfoCriteria criteria={shownCriteria(definition.criteria, resolve)} values={model.values}
                          locale={locale} resolve={resolve}
                          missing={model.missing.map((column) => column.columnName)}
                          onValueChange={model.setValue} onSearch={() => model.search()} />
            {model.missing.length > 0 &&
                <IErrorMessage>{t("Fill mandatory fields:")} {model.missing.map((column) => column.name).join(", ")}</IErrorMessage>}
            {model.searchError && <IErrorMessage>{model.searchError}</IErrorMessage>}
            {zoomError && <IErrorMessage>{zoomError}</IErrorMessage>}
            {xlsx.error && <IErrorMessage>{xlsx.error}</IErrorMessage>}
            <InfoGrid showRadio={!multiple} columns={definition.columns} records={page?.records} row={model.row} loading={model.searching}
                      locale={locale} onRowSelect={model.selectRow} onRowOpen={zoom}
                      checkedRows={model.checkedRows} onCheckedRowsChange={multiple ? model.setCheckedRows : undefined}
                      sortColumn={model.query?.sortColumn} descending={model.query?.descending}
                      onSortBy={page ? model.sortBy : undefined} />
            {page && (page.pageNo > 1 || page.hasNextPage) &&
                <IPaging className="infoPage-paging" pageNo={page.pageNo - 1}
                         pageCount={found === undefined ? undefined : Math.max(1, Math.ceil(found / INFO_PAGE_SIZE))}
                         hasNextPage={page.hasNextPage} pageSize={INFO_PAGE_SIZE} rowCount={rowCount} total={found}
                         onPageChange={(pageNo) => model.goToPage(pageNo + 1)} />}
            <InfoFooter disabled={model.searching} onSearch={() => model.search()} onReset={model.reset} onNew={newRecord.onNew}
                        onZoom={() => zoom(selected[0])} zoomDisabled={selected.length !== 1}
                        selection={multiple ? {
                            rowCount,
                            checkedCount: selected.length,
                            onSelectAll: () => model.setCheckedRows(page!.records.map((_, index) => index)),
                            onDeselectAll: () => model.setCheckedRows([]),
                        } : undefined}
                        onExport={xlsx.allowed ? xlsx.run : undefined} exportDisabled={rowCount === 0 || xlsx.exporting}
                        onCancel={onClose ?? closeTab} />
            {page && <InfoStatusBar selectedCount={selected.length} rowCount={found} />}
            {newRecord.dialog}
        </div>
    )
}

const InfoPage = (props: InfoPageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultInfoPage}
        props={props}
    />
}

InfoPage.key = KEY;
InfoPage.Default = DefaultInfoPage;

export default InfoPage;

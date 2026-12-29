import './materialTransactions.css'
import {useMemo, useRef, useState} from "react";
import type {FormProps} from "../../registry/forms";
import {useCloseTab} from "../../registry/openers";
import IButton from "../../components/button/IButton";
import IConfirmPanel from "../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../components/errorMessage/IErrorMessage";
import IIcon from "../../components/icon/IIcon";
import {GLYPH} from "../../components/icon/glyphs";
import IPaging from "../../components/paging/IPaging";
import IResizableDiv from "../../components/resizableDiv/div/IResizableDiv";
import type {RecordValue} from "../../rest/types";
import useEnv from "../../env/useEnv";
import {contextString, CTX} from "../../env/context";
import InfoCriteria from "../../windowKit/component/infoCriteria/InfoCriteria";
import RecordForm from "../../windowKit/component/recordForm/RecordForm";
import RecordGrid from "../../windowKit/component/recordGrid/RecordGrid";
import WindowLoading from "../../windowKit/component/windowLoading/WindowLoading";
import {toLocale, type RecordValues} from "../../windowKit/domain/fieldValue";
import {customizedTab} from "../../windowKit/domain/gridLayout";
import {criteriaResolver} from "../../windowKit/domain/infoCriteria";
import {useLookupZoom} from "../../windowKit/domain/useZoom";
import useMaterialTransactions from "./useMaterialTransactions";
import {isSalesMovement, transactionCriteria, transactionFilter, transactionSource} from "./transactions";

// ZK's Material Transactions form (`WTrxMaterial`): criteria over the transactions they find, in the
// grid of the window made for it, with paging, ReQuery, Zoom to the transaction's document, OK (which
// searches too, as there), Cancel and the number found.
const MaterialTransactions = ({ onClose }: FormProps) => {
    const context = useEnv((state) => state.context);
    const locale = toLocale(contextString(context, CTX.language));
    const closeTab = useCloseTab();
    const zoom = useLookupZoom();
    const model = useMaterialTransactions();
    const { tab, records } = model;
    const { page, row, loading } = records;
    const [ values, setValues ] = useState<RecordValues>({});
    // The same, for a search that starts as a field is left, before the form shows its value.
    const latest = useRef(values);
    // The current transaction on its own, which the grid's edit button opens.
    const [ single, setSingle ] = useState(false);
    const [ widths, setWidths ] = useState<Record<number, number>>({});
    const [ zoomError, setZoomError ] = useState<string>();
    const criteria = useMemo(() => tab ? transactionCriteria(tab) : [], [tab]);

    const close = onClose ?? closeTab;
    if(model.loadError) return <div className="materialTransactions">
        <IErrorMessage>{model.loadError}</IErrorMessage>
        <IConfirmPanel className="materialTransactions-buttons" onCancel={close} />
    </div>;
    if(!model.definition || !tab) return <div className="materialTransactions"><WindowLoading /></div>;

    const record = page?.records[row];
    const source = record && transactionSource(tab, record.values);
    const search = () => {
        setSingle(false);
        setZoomError(undefined);
        model.search(transactionFilter(latest.current));
    };
    const setValue = (name: string, value: RecordValue) => {
        latest.current = { ...latest.current, [name]: value };
        setValues(latest.current);
    };
    const zoomToSource = () => {
        if(!record || !source) return;
        setZoomError(undefined);
        zoom(source, record.values[source.columnName], isSalesMovement(record.values))
            .then((opened) => { if(!opened) setZoomError(`${source.name} has no window to open.`); })
            .catch((error: unknown) => setZoomError(String(error)));
    };

    return <div className="materialTransactions">
        <IResizableDiv direction={IResizableDiv.direction.north} className="materialTransactions-criteria">
            <InfoCriteria criteria={criteria} values={values} locale={locale} resolve={criteriaResolver(values, context)}
                          onValueChange={setValue} onSearch={search} />
        </IResizableDiv>
        {records.error && <IErrorMessage>{records.error}</IErrorMessage>}
        {zoomError && <IErrorMessage>{zoomError}</IErrorMessage>}
        <div className="materialTransactions-records">
            {single && record
                ? <>
                    <IButton className="materialTransactions-toGrid" buttonType={IButton.type.Muted} title="Grid Toggle" aria-label="Grid Toggle"
                             onClick={() => setSingle(false)}><IIcon glyph={GLYPH.table} /></IButton>
                    <RecordForm windowId={model.definition.id} tab={tab} values={record.values} fieldStates={{}} readOnly locale={locale} />
                </>
                : <RecordGrid tab={customizedTab(tab, undefined, widths)} records={records} locale={locale}
                              onRowSelect={model.selectRow} onSortBy={model.sortBy}
                              onRowOpen={(opened) => {
                                  model.selectRow(opened);
                                  setSingle(true);
                              }}
                              onColumnResize={(fieldId, width) => setWidths({ ...widths, [fieldId]: width })} />}
        </div>
        {page && page.records.length > 0 &&
            <IPaging pageNo={page.pageNo} pageCount={page.pageCount} pageSize={page.pageSize} rowCount={page.records.length}
                     total={page.rowCount} onPageChange={(pageNo) => {
                         setSingle(false);
                         model.goToPage(pageNo);
                     }} />}
        <IConfirmPanel className="materialTransactions-buttons" onOk={search} okDisabled={loading} onCancel={close}>
            <IButton buttonType={IButton.type.Primary} title="ReQuery" aria-label="ReQuery" disabled={loading} onClick={search}>
                <IIcon glyph={GLYPH.refresh} />
            </IButton>
            <IButton buttonType={IButton.type.Primary} title="Zoom" aria-label="Zoom" disabled={loading || !source} onClick={zoomToSource}>
                <IIcon glyph={GLYPH.zoom} />
            </IButton>
        </IConfirmPanel>
        {/* As ZK's status bar: the number found, at the right. */}
        <div className="materialTransactions-status">{page && <span>{page.rowCount}</span>}</div>
    </div>;
}

export default MaterialTransactions;

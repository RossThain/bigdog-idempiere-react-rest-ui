import './priceHistoryDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import idempiere from "idempiere-rest-client";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IPaging from "../../../components/paging/IPaging";
import ITab from "../../../components/tab/ITab";
import ITabBox from "../../../components/tab/ITabBox";
import ITabList from "../../../components/tab/ITabList";
import ITabPanel from "../../../components/tab/ITabPanel";
import runEnvRequest from "../../../env/runEnvRequest";
import {getSubjectName, type HistorySubject} from "../../../rest/priceHistory";
import type {ModelRecord} from "../../../rest/types";
import {HISTORY_TABS, historyColumns, historyTabs, loadHistory, type HistoryTab} from "../../domain/priceHistory";
import InfoGrid from "../infoGrid/InfoGrid";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "priceHistoryDialog" as const;

const PAGE_SIZE = 100;

export interface PriceHistoryDialogProps {
    subject: HistorySubject;
    // Availability is counted for this warehouse; every one without it.
    warehouseId?: number;
    locale?: string;
    onClose: () => void;
}

// ZK's Price History (InvoiceHistory): what a product was sold and bought at, or a business partner
// was charged, and what is reserved, on order, unconfirmed and available to promise. Each tab is read
// when it is first shown.
const DefaultPriceHistoryDialog = ({ subject: opened, warehouseId: openedWarehouse, locale, onClose }: PriceHistoryDialogProps) => {
    // What it was opened for doesn't change behind it.
    const [ { subject, warehouseId } ] = useState({ subject: opened, warehouseId: openedWarehouse });
    const [ name, setName ] = useState("");
    const [ tab, setTab ] = useState<HistoryTab>("price");
    const [ rows, setRows ] = useState<Partial<Record<HistoryTab, ModelRecord[]>>>({});
    const [ errors, setErrors ] = useState<Partial<Record<HistoryTab, string>>>({});
    const [ row, setRow ] = useState(-1);
    const [ pageNo, setPageNo ] = useState(0);
    const dialog = useRef<HTMLDivElement>(null);
    const asked = useRef(new Set<HistoryTab>());
    useEffect(() => dialog.current?.focus(), []);
    useEffect(() => {
        runEnvRequest((authToken) => getSubjectName(authToken, subject)).then(setName, () => undefined);
    }, [subject]);
    useEffect(() => {
        if(asked.current.has(tab)) return;
        asked.current.add(tab);
        loadHistory(tab, subject, warehouseId)
            .then((found) => setRows((current) => ({ ...current, [tab]: found })))
            .catch((e: unknown) => setErrors((current) => ({ ...current, [tab]: idempiere.restError(e).message })));
    }, [tab, subject, warehouseId]);

    const found = rows[tab];
    const error = errors[tab];
    const shown = found?.slice(pageNo * PAGE_SIZE, (pageNo + 1) * PAGE_SIZE);
    const goTo = (page: number) => {
        setPageNo(page);
        setRow(-1);
    };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
    };
    const heading = "Price History";
    return (
        <IOverlay>
            <IDialog fillsPhone ref={dialog} tabIndex={-1} role="dialog" aria-label={heading} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading>{heading}</IDialogHeading>
                <div className={KEY + "-body"}>
                    <div>{name}</div>
                    <ITabBox>
                        <ITabList>
                            {historyTabs(subject.kind).map((key) =>
                                <ITab key={key} selected={key === tab} onTabSelect={() => {
                                    setTab(key);
                                    goTo(0);
                                }}>{t(HISTORY_TABS[key])}</ITab>)}
                        </ITabList>
                        <ITabPanel>
                            <InfoGrid columns={historyColumns(tab, subject.kind)} records={shown} row={row} loading={!found && !error}
                                      locale={locale} onRowSelect={setRow} />
                            {found && found.length > PAGE_SIZE &&
                                <IPaging pageNo={pageNo} pageCount={Math.ceil(found.length / PAGE_SIZE)} pageSize={PAGE_SIZE}
                                         rowCount={shown?.length} total={found.length} onPageChange={goTo} />}
                            {error && <IErrorMessage>{error}</IErrorMessage>}
                        </ITabPanel>
                    </ITabBox>
                </div>
                <IDialogFooter>
                    <IConfirmPanel onOk={onClose} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const PriceHistoryDialog = (props: PriceHistoryDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultPriceHistoryDialog}
        props={props}
    />
}

PriceHistoryDialog.key = KEY;
PriceHistoryDialog.Default = DefaultPriceHistoryDialog;

export default PriceHistoryDialog;

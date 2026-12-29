import './sortTab.css'
import {useEffect, useRef, useState} from "react";
import idempiere from "idempiere-rest-client";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import runEnvRequest from "../../../env/runEnvRequest";
import {CTX} from "../../../env/context";
import {useContextValue} from "../../../env/useEnv";
import {getSortRecords, saveSortChanges, sortChanges, type SortRecords} from "../../../rest/sortTab";
import type {TabDefinition} from "../../../rest/types";
import ChoiceLists from "../../../windowKit/component/choiceLists/ChoiceLists";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "sortTab" as const;

export interface SortTabProps {
    tab: TabDefinition;
    // The record above, whose records are put in order.
    parentId?: number;
    // While there are changes: what saves them, true once saved.
    onSaverChange: (save?: () => Promise<boolean>) => void;
}

// A tab that puts records in order (AD_Tab.IsSortTab), as ZK's ADSortTab: those left out, and those in it.
const DefaultSortTab = ({ tab, parentId, onSaverChange }: SortTabProps) => {
    const clientId = Number(useContextValue(CTX.clientId));
    const [ read, setRead ] = useState<SortRecords>();
    const [ chosen, setChosen ] = useState<number[]>([]);
    // The stored numbers may have gaps, which only a change by the user closes, as ZK's.
    const [ moved, setMoved ] = useState(false);
    const [ error, setError ] = useState<string>();
    const [ saves, setSaves ] = useState(0);
    useEffect(() => {
        let left = false;
        runEnvRequest((authToken) => getSortRecords(authToken, tab, parentId, clientId)).then((records) => {
            if(left) return;
            setRead(records);
            setMoved(false);
            setChosen(records.items.filter((item) => item.shown).map((item) => item.id));
        }).catch((e: unknown) => { if(!left) setError(idempiere.restError(e).message); });
        return () => { left = true; };
    }, [tab, parentId, clientId, saves]);
    const latest = useRef(onSaverChange);
    useEffect(() => { latest.current = onSaverChange; });
    useEffect(() => {
        if(!read) return;
        const changes = moved ? sortChanges(read, chosen) : [];
        latest.current(changes.length === 0 ? undefined : async () => {
            try {
                await runEnvRequest((authToken) => saveSortChanges(authToken, read.columns.table, changes));
                setError(undefined);
                latest.current(undefined);
                return true;
            } catch(e) {
                setError(idempiere.restError(e).message);
                return false;
            } finally {
                setSaves((count) => count + 1);
            }
        });
    }, [read, chosen, moved]);
    useEffect(() => () => latest.current(undefined), []);
    return (
        <div className={KEY}>
            {error && <IErrorMessage>{error}</IErrorMessage>}
            {read ? <ChoiceLists chosenTitle={read.columns.orderName} items={read.items} chosen={chosen} 
                                 onChosenChange={(ids) => { setChosen(ids); setMoved(true); }}
                                 // As ZK's: one of them can't be changed, so none can.
                                 readOnly={tab.readOnly || read.items.some((item) => item.shown && item.locked)} />
                : !error && <WindowLoading />}
        </div>
    );
}

const SortTab = (props: SortTabProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultSortTab}
        props={props}
    />
}

SortTab.key = KEY;
SortTab.Default = DefaultSortTab;

export default SortTab;

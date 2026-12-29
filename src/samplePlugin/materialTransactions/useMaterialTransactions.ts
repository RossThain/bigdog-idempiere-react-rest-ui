import {useEffect, useRef, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import type {TabDefinition, WindowDefinition} from "../../rest/types";
import {getWindowDefinition} from "../../rest/window";
import {getTabRecords, type TabQuery} from "../../rest/windowRecords";
import type {TabRecords} from "../../windowKit/domain/tabRecords";

// AD_Window_ID of "Material Transactions (indirect use)", a core window that ZK's form shows the tab
// of (`TrxMaterial.dynInit`): the same on every iDempiere.
const TRANSACTIONS_WINDOW = 223;

const EMPTY: TabRecords = { page: null, query: {}, loading: false, row: -1 };

const messageOf = (error: unknown) => {
    const shown = idempiere.restError(error);
    return shown.message || shown.title;
}

// The transactions tab and its records: none until the first search, as in ZK.
const useMaterialTransactions = () => {
    const [ definition, setDefinition ] = useState<WindowDefinition>();
    const [ loadError, setLoadError ] = useState<string>();
    const [ records, setRecords ] = useState<TabRecords>(EMPTY);
    // Which search is the latest: an earlier one that answers after it is ignored.
    const latest = useRef(0);

    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => getWindowDefinition(authToken, TRANSACTIONS_WINDOW))
            .then((read) => { if(!cancelled) setDefinition(read); })
            .catch((error: unknown) => { if(!cancelled) setLoadError(messageOf(error)); });
        return () => { cancelled = true; };
    }, []);
    const tab: TabDefinition | undefined = definition?.tabs[0];

    const load = (query: TabQuery) => {
        if(!definition || !tab) return;
        const search = ++latest.current;
        setRecords((now) => ({ ...now, query, loading: true, error: undefined }));
        runEnvRequest((authToken) => getTabRecords(authToken, definition.slug, tab.slug, tab.keyColumnName, undefined, query))
            .then((page) => {
                if(search === latest.current) setRecords({ page, query, loading: false, row: page.records.length > 0 ? 0 : -1 });
            })
            .catch((error: unknown) => {
                if(search === latest.current) setRecords({ ...EMPTY, query, error: messageOf(error) });
            });
    };

    return {
        definition, tab, loadError, records,
        // Keeps the order the grid was sorted in.
        search: (filter: string | undefined) => load({ ...records.query, filter, pageNo: 0 }),
        // The same column again turns the order round.
        sortBy: (sortColumn: string) => load({ ...records.query, sortColumn, pageNo: 0,
            descending: records.query.sortColumn === sortColumn && !records.query.descending }),
        goToPage: (pageNo: number) => load({ ...records.query, pageNo }),
        selectRow: (row: number) => setRecords((now) => ({ ...now, row })),
    };
}

export default useMaterialTransactions;

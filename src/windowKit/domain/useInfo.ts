import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import type {Context} from "../../env/context";
import {getInfoRecords, type InfoPage, type InfoQuery} from "../../rest/info";
import type {InfoColumn, InfoDefinition, RecordValue} from "../../rest/types";
import type {RecordValues} from "./fieldValue";
import {criteriaDefaults, criteriaResolver, missingCriteria, searchParameters, shownCriteria} from "./infoCriteria";
import {startInfo, type InfoOpener, type InfoStart} from "./infoStart";

export interface InfoModel {
    definition?: InfoDefinition;
    loadError?: string;
    values: RecordValues;
    setValue: (name: string, value: RecordValue) => void;
    // Clears the criteria back to their defaults.
    reset: () => void;
    // Searches with the shown criteria, from the first page; not while a mandatory one is empty.
    search: () => void;
    // The mandatory criteria a search found empty, until they are filled.
    missing: InfoColumn[];
    // Pages through, or sorts, what the last search found; pages count from 1.
    goToPage: (pageNo: number) => void;
    // Sorts by a column, the other way when it already sorts by it.
    sortBy: (columnName: string) => void;
    searching: boolean;
    // The last search: what it was by and how it sorts.
    query?: InfoQuery;
    page?: InfoPage;
    searchError?: string;
    // The selected result's place in the page; -1 for none.
    row: number;
    selectRow: (row: number) => void;
    // The ticked results' places in the page, in the order they were ticked, where several can be
    // chosen. None after a search, as ZK's multiple selection.
    checkedRows: number[];
    setCheckedRows: (rows: number[]) => void;
}

// An info window by its AD_InfoWindow_ID: its criteria with their defaults, and searching it.
// `context` is what criteria logic reads besides the criteria: the login context. A search field
// passes how it opened the info window (`opener`), and what `startInfo` already found with it
// (`started`); both are read once, when the info window loads.
const useInfo = (infoWindowId: number | undefined, context: Context, opener?: InfoOpener,
                 started?: InfoStart): InfoModel => {
    const [ definition, setDefinition ] = useState<InfoDefinition>();
    const [ readError, setReadError ] = useState<string>();
    const nothing = infoWindowId === undefined && !opener?.general;
    const loadError = nothing ? "No info window to open" : readError;
    const [ values, setValues ] = useState<RecordValues>({});
    const [ searching, setSearching ] = useState(false);
    const [ page, setPage ] = useState<InfoPage>();
    const [ query, setQuery ] = useState<InfoQuery>();
    const [ searchError, setSearchError ] = useState<string>();
    const [ row, setRow ] = useState(-1);
    const [ checkedRows, setCheckedRows ] = useState<number[]>([]);
    // A search was refused for empty mandatory criteria.
    const [ refused, setRefused ] = useState(false);

    // Read once: the info window doesn't reload when the opener's record changes behind it.
    const [ first ] = useState(() => ({ opener: opener ?? {}, started, context }));
    const openerResolve = first.opener.resolve;

    useEffect(() => {
        if(nothing) return;
        let cancelled = false;
        const begin = first.started && first.started.definition.id === (infoWindowId ?? 0)
            ? Promise.resolve(first.started) : startInfo(infoWindowId, first.context, first.opener);
        begin.then((start) => {
            if(cancelled) return;
            setDefinition(start.definition);
            setValues(start.values);
            setSearchError(start.searchError);
            if(start.search && start.found) {
                setQuery(start.search);
                setPage(start.found);
                setRow(start.found.records.length > 0 ? 0 : -1);
                setCheckedRows([]);
            }
        }).catch((error) => {
            if(!cancelled) setReadError(idempiere.restError(error).message);
        });
        return () => { cancelled = true; };
    }, [infoWindowId, first, nothing]);

    const load = (search: InfoQuery, pageNo: number) => {
        if(!definition || searching) return;
        setQuery(search);
        setSearching(true);
        setSearchError(undefined);
        runEnvRequest((authToken) => getInfoRecords(authToken, definition, search, pageNo))
            .then((read) => {
                setPage(read);
                setRow(read.records.length > 0 ? 0 : -1);
                setCheckedRows([]);
            })
            .catch((error) => setSearchError(idempiere.restError(error).message))
            .finally(() => setSearching(false));
    };

    const shown = definition ? shownCriteria(definition.criteria, criteriaResolver(values, context, openerResolve)) : [];
    const missing = refused ? missingCriteria(shown, values) : [];
    const search = () => {
        if(!definition) return;
        const empty = missingCriteria(shown, values).length > 0;
        setRefused(empty);
        if(empty) return;
        load({ criteria: searchParameters(shown, values), sortColumn: query?.sortColumn, descending: query?.descending }, 1);
    };

    return {
        definition, loadError, values, searching, query, page, searchError, row, search, missing,
        goToPage: (pageNo) => query && load(query, pageNo),
        sortBy: (columnName) => query && load({ ...query, sortColumn: columnName,
            descending: query.sortColumn === columnName && !query.descending }, 1),
        setValue: (name, value) => setValues((current) => ({ ...current, [name]: value })),
        reset: () => definition && setValues(criteriaDefaults(definition.criteria, context, openerResolve)),
        selectRow: setRow,
        checkedRows,
        setCheckedRows,
    };
}

export default useInfo;

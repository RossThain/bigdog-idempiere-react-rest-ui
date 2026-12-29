import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import {definitionsFor, getSearchDefinitions, getSearchPageSize, searchRecords, type SearchDefinitions,
    type SearchHit} from "../../rest/recordSearch";

// How long typing pauses before a search is sent.
const SEARCH_DELAY = 300;

export interface RecordSearch {
    // ZK's guide, shown with nothing to search: every transaction code and its definition's name.
    guide?: SearchDefinitions["guide"];
    hits: SearchHit[];
    searching: boolean;
    error?: string;
}

const message = (error: unknown) => {
    const shown = idempiere.restError(error);
    return shown.message || shown.title;
}

// ZK's record search for the typed text, while `active`: the definitions are read the first time
// it is, then each pause in typing searches. "/CODE text" searches the definitions with that code;
// plain text those without one; nothing (or "/" and a code alone) shows the guide.
const useRecordSearch = (typed: string, active: boolean): RecordSearch => {
    const [ definitions, setDefinitions ] = useState<SearchDefinitions & { pageSize: number }>();
    const [ loadError, setLoadError ] = useState<string>();
    const [ result, setResult ] = useState<{ typed: string; hits: SearchHit[]; error?: string }>();

    useEffect(() => {
        if(!active || definitions || loadError) return;
        runEnvRequest(async (authToken) => ({
            ...await getSearchDefinitions(authToken),
            pageSize: await getSearchPageSize(authToken),
        }))
            .then(setDefinitions)
            .catch((e: unknown) => setLoadError(message(e)));
    }, [active, definitions, loadError]);

    const showsGuide = typed === "" || (typed.startsWith("/") && !/\s/.test(typed.trim()));
    useEffect(() => {
        if(!active || !definitions || showsGuide) return;
        const { definitions: used, text } = definitionsFor(definitions.searchable, typed);
        let cancelled = false;
        const timer = setTimeout(() => {
            runEnvRequest((authToken) => Promise.all(used.map((d) => searchRecords(authToken, d, text, definitions.pageSize))))
                .then((found) => {
                    if(cancelled) return;
                    // Grouped by window, as ZK sorts them, in the order each window's search gave them.
                    const hits = found.flat().sort((a, b) => a.windowName.localeCompare(b.windowName));
                    setResult({ typed, hits });
                })
                .catch((e: unknown) => { if(!cancelled) setResult({ typed, hits: [], error: message(e) }); });
        }, SEARCH_DELAY);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [active, definitions, typed, showsGuide]);

    if(loadError) return { hits: [], searching: false, error: loadError };
    if(!definitions) return { hits: [], searching: active };
    if(showsGuide) return { guide: definitions.guide, hits: [], searching: false };
    const current = result?.typed === typed ? result : undefined;
    return { hits: current?.hits ?? [], searching: !current, error: current?.error };
}

export default useRecordSearch;

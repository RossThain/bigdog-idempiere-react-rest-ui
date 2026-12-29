import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import type {Context} from "../../env/context";
import {getGeneralInfoDefinition, type GeneralSearch} from "../../rest/generalInfo";
import {getInfoDefinition, getInfoRecords, type InfoPage, type InfoQuery} from "../../rest/info";
import type {InfoDefinition} from "../../rest/types";
import type {RecordValues} from "./fieldValue";
import {criteriaDefaults, criteriaResolver, missingCriteria, queryValueSearches, searchParameters, shownCriteria} from "./infoCriteria";
import type {VariableResolver} from "./logicEvaluator";

// How a search field opens an info window.
export interface InfoOpener {
    // The record the field is on: criteria logic reads it before the login context.
    resolve?: VariableResolver;
    // What was typed in the field, searched as ZK does when the info window opens (see
    // `queryValueSearches`), split over these display columns of the field's lookup.
    queryValue?: { text: string; displayColumns: string[] };
    // What to search where the field's table has no info window: ZK's general search.
    general?: GeneralSearch;
}

// An info window as it opens: its definition, the criteria filled in, and what the typed text
// found, if anything.
export interface InfoStart {
    definition: InfoDefinition;
    values: RecordValues;
    search?: InfoQuery;
    found?: InfoPage;
    // A search that failed; the criteria are still shown.
    searchError?: string;
}

// Reads an info window and runs the opener's typed text, as ZK's InfoWindow does when it opens.
// A search field calls it before showing the info window: one record found is taken without it.
export const startInfo = async (infoWindowId: number | undefined, context: Context, opener: InfoOpener = {}): Promise<InfoStart> => {
    const definition = await runEnvRequest((authToken) => opener.general
        ? getGeneralInfoDefinition(authToken, opener.general) : getInfoDefinition(authToken, infoWindowId!));
    const { queryValue, resolve } = opener;
    const defaults = criteriaDefaults(definition.criteria, context, resolve);
    if(!queryValue || queryValue.text.trim() === "") return { definition, values: defaults };
    const { searches, fallback } = queryValueSearches(definition.criteria, queryValue.text, queryValue.displayColumns);
    try {
        for(const tried of searches) {
            const values = { ...defaults, ...tried };
            const shown = shownCriteria(definition.criteria, criteriaResolver(values, context, resolve));
            if(missingCriteria(shown, values).length > 0) continue;
            const search: InfoQuery = { criteria: searchParameters(shown, values) };
            const found = await runEnvRequest((authToken) => getInfoRecords(authToken, definition, search, 1));
            if(found.records.length > 0) return { definition, values, search, found };
        }
    } catch(error) {
        return { definition, values: { ...defaults, ...fallback }, searchError: idempiere.restError(error).message };
    }
    return { definition, values: { ...defaults, ...fallback } };
}

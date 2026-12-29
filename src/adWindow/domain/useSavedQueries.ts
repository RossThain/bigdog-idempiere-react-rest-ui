import {useCallback, useEffect, useMemo, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import {useContextValue} from "../../env/useEnv";
import {CTX} from "../../env/context";
import {getLookupChoice, getLookupSource} from "../../rest/lookups";
import type {FieldDefinition, TabDefinition} from "../../rest/types";
import {canSaveUserQuery, getTabUU, getUserQueries, saveUserQuery, type UserQuery, type UserQueryScope} from "../../rest/userQueries";
import type {AdvancedRow} from "./findAdvanced";
import {findKind} from "./findFilter";
import {parseQuery, type ParsedQuery} from "./savedQuery";

// The saved queries of a tab's Find window: the ones the user may pick, and opening and saving one.
// They are read again when `refreshKey` changes.
const useSavedQueries = (tab: TabDefinition, refreshKey?: unknown) => {
    const clientId = Number(useContextValue(CTX.clientId) ?? 0);
    const userId = Number(useContextValue(CTX.userId) ?? 0);
    const roleId = Number(useContextValue(CTX.roleId) ?? 0);
    const scope: UserQueryScope = useMemo(() => ({ tabId: tab.id, clientId, userId, roleId }), [tab.id, clientId, userId, roleId]);
    const [ queries, setQueries ] = useState<UserQuery[]>([]);
    const [ tabUU, setTabUU ] = useState<string>();
    const [ error, setError ] = useState<string>();

    const load = useCallback(() => runEnvRequest((authToken) =>
        Promise.all([getUserQueries(authToken, scope), getTabUU(authToken, scope.tabId)])), [scope]);

    useEffect(() => {
        let cancelled = false;
        load()
            .then(([ found, uu ]) => {
                if(cancelled) return;
                setQueries(found);
                setTabUU(uu);
            })
            .catch((reason: unknown) => { if(!cancelled) setError(String(reason)); });
        return () => { cancelled = true; };
    }, [load, refreshKey]);

    // The query's rows, with each lookup's name read in place of its id.
    const open = useCallback(async (query: UserQuery, fields: FieldDefinition[]): Promise<ParsedQuery> => {
        const parsed = parseQuery(query.code, fields, tabUU);
        if(parsed.error !== undefined) return parsed;
        const rows = await Promise.all(parsed.rows.map((row) => named(row, fields)));
        return { ...parsed, rows };
    }, [tabUU]);

    // Saves the code under the name: the query of that name when the user may change it, else a
    // new one of their own. Gives the saved query, as read again.
    const save = useCallback(async (name: string, code: string): Promise<UserQuery | undefined> => {
        const existing = queries.find((query) => query.name === name);
        if(existing && !canSaveUserQuery(existing, scope)) throw new Error(`The query "${name}" isn't yours to change.`);
        const id = await runEnvRequest((authToken) => saveUserQuery(authToken, {
            id: existing?.id, name, tabId: tab.id, tableId: tab.tableId, userId, code,
        }));
        const [ found ] = await load();
        setQueries(found);
        return found.find((query) => query.id === id);
    }, [queries, scope, tab.id, tab.tableId, userId, load]);

    const canSave = useCallback((query: UserQuery) => canSaveUserQuery(query, scope), [scope]);

    return { queries, tabUU, error, open, save, canSave };
}

// A lookup row's name, read by its id. One that can't be read keeps showing its id.
const named = async (row: AdvancedRow, fields: FieldDefinition[]): Promise<AdvancedRow> => {
    const field = fields.find((candidate) => candidate.columnName === row.column);
    const id = row.choice?.id;
    if(!field || findKind(field) !== "lookup" || typeof id !== "number") return row;
    try {
        const choice = await runEnvRequest(async (authToken) => {
            const source = await getLookupSource(authToken, field);
            return source ? getLookupChoice(authToken, source, id) : undefined;
        });
        return choice ? { ...row, choice: { id, identifier: choice.name } } : row;
    } catch {
        return row;
    }
}

export default useSavedQueries;

import {useEffect, useMemo, useRef, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import {saveCombination, type AccountSchema} from "../../rest/accounts";
import type {FieldDefinition, Lookup, ModelRecord, RecordValue, TabDefinition, WindowDefinition} from "../../rest/types";
import {getWindowDefinition} from "../../rest/window";
import {getTabRecords, type TabQuery} from "../../rest/windowRecords";
import {accountElements, combinationFilter, elementIds, missingElements} from "./accounts";
import {contextText, type RecordValues} from "./fieldValue";
import type {VariableResolver} from "./logicEvaluator";
import type {TabRecords} from "./tabRecords";
import {t} from "../../registry/translate";

// AD_Window_ID of "Account Combination", a core window whose tab ZK's dialog shows: the same on every iDempiere.
const COMBINATION_WINDOW = 153;

// Columns ZK's dialog leaves out of its grid.
const HIDDEN = new Set(["AD_Client_ID", "IsActive", "IsFullyQualified"]);

const EMPTY: TabRecords = { page: null, query: {}, loading: false, row: -1 };

const accountOf = (record: ModelRecord): Lookup => ({ id: record.id, identifier: String(record.values.Combination ?? "") });

// The account dialog's state: a combination's parts, and the combinations found by them.
const useAccountDialog = (schema: AccountSchema, combinationId: number, resolveRecord: VariableResolver | undefined) => {
    const [ definition, setDefinition ] = useState<WindowDefinition>();
    const [ values, setValues ] = useState<RecordValues>({});
    const [ records, setRecords ] = useState<TabRecords>(EMPTY);
    const [ saving, setSaving ] = useState(false);
    const [ error, setError ] = useState<string>();
    // Which search is the latest: an earlier one that answers after it is ignored.
    const latest = useRef(0);
    const failed = (e: unknown) => setError(idempiere.restError(e).message);

    const elements = useMemo(() => accountElements(schema), [schema]);
    const tab = useMemo((): TabDefinition | undefined => {
        const first = definition?.tabs[0];
        return first && { ...first, fields: first.fields.filter((field) => !HIDDEN.has(field.columnName)) };
    }, [definition]);
    // Kept: a lookup reads its choices again for another field.
    const fields = useMemo((): FieldDefinition[] => {
        const shown = [...(schema.hasAlias ? [{ columnName: "Alias", name: "", mandatory: false }] : []),
            { columnName: "Combination", name: "", mandatory: false }, ...elements];
        return shown.flatMap(({ columnName, name, mandatory }) => {
            const field = tab?.fields.find((candidate) => candidate.columnName === columnName);
            return field ? [{ ...field, name: name || field.name, mandatory }] : [];
        });
    }, [schema, elements, tab]);

    const load = (window: WindowDefinition, query: TabQuery) => {
        const search = ++latest.current;
        setError(undefined);
        setRecords((now) => ({ ...now, query, loading: true }));
        const { slug, keyColumnName } = window.tabs[0];
        runEnvRequest((authToken) => getTabRecords(authToken, window.slug, slug, keyColumnName, undefined, query)).then((page) => {
            if(search !== latest.current) return;
            setRecords({ page, query, loading: false, row: page.records.length > 0 ? 0 : -1 });
            // One found is the one: its parts are filled in.
            if(page.records.length === 1) setValues(page.records[0].values);
        }).catch((e: unknown) => {
            if(search !== latest.current) return;
            setRecords({ ...EMPTY, query });
            failed(e);
        });
    };
    const openCurrent = (window: WindowDefinition) => {
        setValues({});
        if(combinationId > 0) load(window, { filter: `C_ValidCombination_ID eq ${combinationId}` });
        else setRecords(EMPTY);
    };

    useEffect(() => {
        let cancelled = false;
        runEnvRequest((authToken) => getWindowDefinition(authToken, COMBINATION_WINDOW)).then((read) => {
            if(cancelled) return;
            setDefinition(read);
            openCurrent(read);
        }).catch((e: unknown) => { if(!cancelled) failed(e); });
        return () => { cancelled = true; };
        // It opens once, on the field's combination.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const selected = records.page?.records[records.row];
    const sameParts = selected !== undefined && elements.length > 0
        && JSON.stringify(elementIds(elements, selected.values)) === JSON.stringify(elementIds(elements, values));
    const resolve: VariableResolver = (name) => name === "C_AcctSchema_ID" ? String(schema.id)
        : name in values ? contextText(values[name]) : resolveRecord?.(name);

    return {
        tab, fields, values, records, error, resolve,
        busy: saving || records.loading,
        description: String(sameParts ? selected.values.Description ?? "" : ""),
        // The combination chosen; undefined when the parts filled in aren't its.
        current: sameParts ? accountOf(selected) : undefined,
        rowAccount: (row: number): Lookup | undefined => {
            const record = records.page?.records[row];
            return record && accountOf(record);
        },
        setValue: (columnName: string, value: RecordValue) => setValues((now) => ({ ...now, [columnName]: value })),
        selectRow: (row: number) => {
            setRecords((now) => ({ ...now, row }));
            const record = records.page?.records[row];
            if(record) setValues(record.values);
        },
        find: () => { if(definition) load(definition, { filter: combinationFilter(schema.id, elements, values) }); },
        ignore: () => { if(definition) openCurrent(definition); },
        sortBy: (sortColumn: string) => {
            const { query } = records;
            if(definition) load(definition, { ...query, sortColumn, pageNo: 0, descending: query.sortColumn === sortColumn && !query.descending });
        },
        goToPage: (pageNo: number) => { if(definition) load(definition, { ...records.query, pageNo }); },
        // False, with the message shown, when a mandatory part is empty.
        checkMandatory: (): boolean => {
            const missing = missingElements(elements, values);
            setError(missing.length > 0 ? `${t("Fill mandatory fields:")} ${missing.map(({ name }) => name).join(", ")}` : undefined);
            return missing.length === 0;
        },
        // The parts' combination, found or created, then shown; undefined when it was refused.
        save: async (): Promise<Lookup | undefined> => {
            setSaving(true);
            setError(undefined);
            try {
                const saved = await runEnvRequest((authToken) => saveCombination(authToken, schema.id, elementIds(elements, values),
                    schema.hasAlias ? String(values.Alias ?? "").trim() : undefined));
                if(definition) load(definition, { filter: `C_ValidCombination_ID eq ${saved.id}` });
                return { id: saved.id, identifier: saved.combination };
            } catch(e) {
                failed(e);
                return undefined;
            } finally {
                setSaving(false);
            }
        },
    };
}

export default useAccountDialog;

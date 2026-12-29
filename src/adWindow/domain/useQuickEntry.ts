import {useEffect, useRef, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import type {RecordValue} from "../../rest/types";
import {getWindowDefinition} from "../../rest/window";
import {addHiddenValues, getTabRecord, writeTabRecord, type RecordTarget} from "../../rest/windowRecords";
import {getLinkedId} from "../../rest/zoom";
import {withLiteralDefaults} from "../../windowKit/domain/literalDefaults";
import type {VariableResolver} from "../../windowKit/domain/logicEvaluator";
import {isToSave, missingQuickFields, quickEntryTabs, withSaved} from "./quickEntry";
import {createWindowState, newRecord, sentValues, setRecord, setValue, type WindowState} from "./windowState";
import {t} from "../../registry/translate";

// The window at the record, or at a new one, with a record or a new one in each detail tab: the one the
// calling window names (its C_BPartner_Location_ID...), when it is this record's.
const start = async (windowId: number, recordId: number | undefined, isSOTrx: boolean, resolve: VariableResolver): Promise<WindowState> => {
    const definition = await runEnvRequest((authToken) => getWindowDefinition(authToken, windowId));
    let state = createWindowState(definition, { IsSOTrx: isSOTrx ? "Y" : "N" });
    for(const { index, tab } of quickEntryTabs(definition)) {
        const id = index === 0 ? recordId : recordId !== undefined && tab.keyColumnName ? Number(resolve(tab.keyColumnName) || 0) : 0;
        const { linkColumnName } = tab;
        const isIts = index === 0 || (!!id && linkColumnName !== undefined
            && await runEnvRequest((authToken) => getLinkedId(authToken, tab.tableName, id, linkColumnName)).catch(() => undefined) === recordId);
        if(id && isIts) {
            const [ record ] = await runEnvRequest(async (authToken) =>
                addHiddenValues(authToken, tab, [await getTabRecord(authToken, definition.slug, tab.slug, id, tab.keyColumnName)]));
            state = setRecord(state, index, record);
        } else {
            // A new detail record's defaults need its parent saved: until then, only the plain ones.
            const defaults = index > 0 ? {} : (await runEnvRequest((authToken) =>
                writeTabRecord(authToken, definition.slug, { tabSlug: tab.slug }, {}, false, tab.keyColumnName))).values;
            state = newRecord(state, index, withLiteralDefaults(tab.fields, defaults));
        }
    }
    return state;
}

// Quick entry's state: undefined `recordId` for a new record.
const useQuickEntry = (windowId: number, recordId: number | undefined, isSOTrx: boolean, resolve: VariableResolver) => {
    const [ state, setState ] = useState<WindowState>();
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    // What the calling window's record was when it opened.
    const caller = useRef(resolve);
    useEffect(() => {
        let cancelled = false;
        start(windowId, recordId, isSOTrx, caller.current)
            .then((loaded) => { if(!cancelled) setState(loaded); })
            .catch((e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); });
        return () => { cancelled = true; };
    }, [windowId, recordId, isSOTrx]);

    // Saves the main record, then the detail records something was typed in. Resolves with the main
    // record's id; undefined when it wasn't all saved, what was being kept, so saving again goes on from there.
    const save = async (): Promise<number | undefined> => {
        if(!state) return undefined;
        const tabs = quickEntryTabs(state.definition);
        const missing = missingQuickFields(state, tabs, useEnv.getState().context);
        if(missing.length > 0) {
            setError(`${t("Fill mandatory fields:")} ${missing.map(({ field }) => field.name).join(", ")}`);
            return undefined;
        }
        setBusy(true);
        setError(undefined);
        let current = state;
        try {
            for(const { index, tab } of tabs) {
                if(!isToSave(current, index)) continue;
                const { saved } = current.tabs[index];
                const target: RecordTarget = saved ? { tabSlug: tab.slug, recordId: saved.id } : { tabSlug: tab.slug,
                    parent: index === 0 ? undefined : { tabSlug: current.definition.tabs[0].slug, recordId: current.tabs[0].saved!.id } };
                const values = sentValues(tab.fields, current.tabs[index]);
                const record = await runEnvRequest((authToken) =>
                    writeTabRecord(authToken, current.definition.slug, target, values, true, tab.keyColumnName));
                current = withSaved(current, index, record);
            }
            return current.tabs[0].saved?.id;
        } catch(e) {
            setError(idempiere.restError(e).message);
            return undefined;
        } finally {
            setState(current);
            setBusy(false);
        }
    };

    return {
        state, busy, error, save,
        setValue: (tabIndex: number, columnName: string, value: RecordValue) =>
            setState((shown) => shown?.definition.tabs[tabIndex].fields.some((field) => field.columnName === columnName)
                ? setValue(shown, tabIndex, columnName, value) : shown),
    };
}

export default useQuickEntry;

import './findDialog.css'
import {useEffect, useRef, useState, type FormEvent} from "react";
import IGroupBox from "../../../components/groupBox/IGroupBox";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import type {TabDefinition} from "../../../rest/types";
import type {VariableResolver} from "../../../windowKit/domain/logicEvaluator";
import {findFields, findFilter, type FindValues} from "../../domain/findFilter";
import {advancedFields, advancedFilter, newRow, type AdvancedRow} from "../../domain/findAdvanced";
import FindAdvanced from "../findAdvanced/FindAdvanced";
import FindField from "../findField/FindField";
import FindHeading, {type FindTab} from "../findHeading/FindHeading";
import FindButtons from "../findButtons/FindButtons";
import FindToolbar from "../findToolbar/FindToolbar";
import SaveQueryDialog from "../saveQueryDialog/SaveQueryDialog";
import {advancedCode, lookupCode, withHistory, type HistoryRange} from "../../domain/savedQuery";
import useSavedQueries from "../../domain/useSavedQueries";
import type {UserQuery} from "../../../rest/userQueries";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "findDialog" as const;

export interface FindDialogProps {
    tab: TabDefinition;
    // What was filled in the last time, shown again.
    values: FindValues;
    // The Advanced tab's rows the last time, shown again.
    rows?: AdvancedRow[];
    locale?: string;
    // The window's context variables, for the lookups' validation rules.
    resolve?: VariableResolver;
    // Find with the filter (undefined: every record) and what was filled in, on both tabs.
    // With the saved query picked, if any, as ZK's toolbar then shows it.
    onFind: (filter: string | undefined, values: FindValues, rows: AdvancedRow[], queryId?: number) => void;
    // Closes Find and starts a new record; left out when the tab can't take one.
    onNew?: () => void;
    onCancel: () => void;
}

// ZK's Find window over the window: Saved Query and History above its two tabs. Picking a saved
// query opens it in Advanced; Save saves the tab shown under the picked query, or a new name;
// History finds only records created in the last year, month, week or day, on either tab.
// Lookup Record: a row for each column marked
// for selection and the tab's other fields behind "...". Advanced: conditions on any of those fields,
// joined by AND or OR and grouped by brackets. OK (or Enter) finds the records by the tab shown;
// with nothing filled in, every record. On Lookup Record only: New starts a new record instead, and
// Reset empties the fields; Cancel (or Escape) closes it.
const DefaultFindDialog = ({ tab, values: initial, rows: initialRows, locale, resolve, onFind, onNew, onCancel }: FindDialogProps) => {
    const [ values, setValues ] = useState<FindValues>(initial);
    const [ rows, setRows ] = useState<AdvancedRow[]>(() => initialRows?.length ? initialRows : [newRow()]);
    const [ shown, setShown ] = useState<FindTab>("lookup");
    const [ error, setError ] = useState<string>();
    const [ history, setHistory ] = useState<HistoryRange>("");
    const [ query, setQuery ] = useState<UserQuery>();
    // Naming a new query: open, with why the last save failed.
    const [ naming, setNaming ] = useState<{ error?: string }>();
    const saved = useSavedQueries(tab);
    const { fields, more } = findFields(tab);
    const searchable = [...fields, ...more];

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if(shown === "lookup") {
            onFind(withHistory(findFilter(searchable, values, locale), history), values, rows, query?.id);
            return;
        }
        const advanced = advancedFilter(searchable, rows, locale);
        if(advanced.error) setError(advanced.error);
        else onFind(withHistory(advanced.filter, history), values, rows, query?.id);
    };

    // As ZK's: no query empties Advanced; a query opens in it, with its History.
    const pickQuery = (picked: UserQuery | undefined) => {
        setError(undefined);
        setQuery(picked);
        if(!picked) {
            setRows([newRow()]);
            return;
        }
        saved.open(picked, searchable)
            .then((opened) => {
                if(opened.error !== undefined) {
                    setError(opened.error);
                    return;
                }
                setRows(opened.rows.length ? opened.rows : [newRow()]);
                setHistory(opened.history);
                setShown("advanced");
            })
            .catch((reason: unknown) => setError(String(reason)));
    };

    const code = () => shown === "lookup" ? lookupCode(searchable, values, history, saved.tabUU)
        : advancedCode(searchable, rows, history, saved.tabUU);
    const saveAs = (name: string, onError: (message: string) => void) => {
        const written = code();
        if(!written) {
            onError(t("Fill in something to find before saving the query."));
            return;
        }
        saved.save(name, written)
            .then((written) => {
                setNaming(undefined);
                setError(undefined);
                setQuery(written);
            })
            .catch((reason: unknown) => onError(reason instanceof Error ? reason.message : String(reason)));
    };
    const save = () => {
        if(query) saveAs(query.name, setError);
        else setNaming({});
    };
    const form = useRef<HTMLFormElement>(null);
    const cancel = useRef(onCancel);
    useEffect(() => { cancel.current = onCancel; });
    // The first field takes the focus, and Escape cancels wherever the focus is, as in ZK.
    useEffect(() => {
        form.current?.querySelector("input")?.focus();
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            if(event.key !== "Escape" || event.defaultPrevented) return;
            event.preventDefault();
            cancel.current();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);
    const row = (field: TabDefinition["fields"][number]) =>
        <FindField key={field.id} field={field} value={values[field.columnName] ?? { from: "" }} resolve={resolve}
                   onChange={(value) => setValues({ ...values, [field.columnName]: value })} />;

    return (
        <div className="findDialog-shade">
            <form ref={form} className="findDialog" role="dialog" aria-label={t("Find {0}", tab.name)} onSubmit={submit}>
                <FindToolbar queries={saved.queries} queryId={query?.id} onQuerySelect={pickQuery}
                             canSave={!query || saved.canSave(query)} onSave={save}
                             history={history} onHistoryChange={setHistory} />
                <FindHeading selected={shown} onTabSelect={(next) => {
                    setShown(next);
                    setError(undefined);
                }} />
                <div className="findDialog-fields">
                    {shown === "lookup" ? <>
                        {fields.map(row)}
                        {more.length > 0 && <IGroupBox title="…" collapsible defaultCollapsed>{more.map(row)}</IGroupBox>}
                    </> : <FindAdvanced fields={advancedFields(searchable)} rows={rows} resolve={resolve}
                                        onChange={(changed) => {
                                            setRows(changed);
                                            setError(undefined);
                                        }} />}
                </div>
                {(error ?? saved.error) && <IErrorMessage className="findDialog-error">{error ?? saved.error}</IErrorMessage>}
                {/* As ZK's, New and Reset are on the Lookup Record tab only. */}
                <FindButtons onNew={shown === "lookup" ? onNew : undefined}
                             onReset={shown === "lookup" ? () => setValues({}) : undefined} onCancel={onCancel} />
            </form>
            {naming &&
                <SaveQueryDialog error={naming.error} onCancel={() => setNaming(undefined)}
                                 onSave={(name) => saveAs(name, (message) => setNaming({ error: message }))} />}
        </div>
    );
}

const FindDialog = (props: FindDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFindDialog}
        props={props}
    />
}

FindDialog.key = KEY;
FindDialog.Default = DefaultFindDialog;

export default FindDialog;

import './savedQuerySelector.css'
import type {ComponentProps} from "react";
import ISelector from "../../../components/selector/ISelector";
import type {TabDefinition} from "../../../rest/types";
import type {UserQuery} from "../../../rest/userQueries";
import useSavedQueries from "../../domain/useSavedQueries";
import {findFields} from "../../domain/findFilter";
import type {AdvancedRow} from "../../domain/findAdvanced";
import type {HistoryRange} from "../../domain/savedQuery";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "savedQuerySelector" as const;

export interface SavedQuerySelectorProps extends Omit<ComponentProps<"span">, "onError"> {
    tab: TabDefinition;
    // The query picked, or undefined for none.
    queryId?: number;
    // Read the queries again when it changes, as after Find, where one may have been saved.
    refreshKey?: unknown;
    // A query was picked, opened into its Advanced rows and History; or none, to find every record.
    onApply: (query: { query: UserQuery; rows: AdvancedRow[]; history: HistoryRange } | undefined) => void;
    // "** New Query **" was picked: as ZK's, it opens Find.
    onNewQuery: () => void;
    onError: (message: string) => void;
}

const NONE = { id: 0, name: "" };
const NEW = { id: -1, name: "** New Query **" };

// The window toolbar's saved queries of the shown tab, as ZK's (ADWindowToolbar's fQueryName): an
// empty entry, the queries, then New Query. Picking one applies it at once, as Find's OK would.
const DefaultSavedQuerySelector = ({ className, tab, queryId, refreshKey, onApply, onNewQuery, onError, ...rest }: SavedQuerySelectorProps) => {
    const saved = useSavedQueries(tab, refreshKey);
    const options = [NONE, ...saved.queries, NEW];
    const pick = (option: typeof NONE) => {
        if(option.id === NEW.id) {
            onNewQuery();
            return;
        }
        const query = saved.queries.find((candidate) => candidate.id === option.id);
        if(!query) {
            onApply(undefined);
            return;
        }
        const { fields, more } = findFields(tab);
        saved.open(query, [...fields, ...more])
            .then((opened) => {
                if(opened.error !== undefined) onError(opened.error);
                else onApply({ query, rows: opened.rows, history: opened.history });
            })
            .catch((reason: unknown) => onError(String(reason)));
    };
    return (
        <span {...rest} className={"savedQuerySelector" + (className ? " " + className : "")}>
            <ISelector aria-label={t("Select Query")} title={t("Select Query")} placeholder={t("Select Query")} options={options}
                       selectedIndex={Math.max(0, options.findIndex((option) => option.id === queryId))}
                       optionToString={(option) => (option as typeof NONE).name}
                       onSelect={(option) => pick(option as typeof NONE)} />
        </span>
    );
}

const SavedQuerySelector = (props: SavedQuerySelectorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultSavedQuerySelector}
        props={props}
    />
}

SavedQuerySelector.key = KEY;
SavedQuerySelector.Default = DefaultSavedQuerySelector;

export default SavedQuerySelector;

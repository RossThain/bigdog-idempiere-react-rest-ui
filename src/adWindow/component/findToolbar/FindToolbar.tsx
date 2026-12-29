import './findToolbar.css'
import {useId, type ComponentProps} from "react";
import ISelector from "../../../components/selector/ISelector";
import IToolbar from "../../../components/toolbar/IToolbar";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import type {UserQuery} from "../../../rest/userQueries";
import {HISTORY_RANGES, type HistoryRange} from "../../domain/savedQuery";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "findToolbar" as const;

export interface FindToolbarProps extends Omit<ComponentProps<"div">, "onSelect"> {
    // The saved queries the user may pick, by name.
    queries: UserQuery[];
    // The query picked, or undefined for none (a new one).
    queryId?: number;
    onQuerySelect: (query: UserQuery | undefined) => void;
    // False while the picked query isn't the user's to change.
    canSave: boolean;
    onSave: () => void;
    history: HistoryRange;
    onHistoryChange: (history: HistoryRange) => void;
}

// No query picked: the first option, as ZK's empty entry.
const NONE = { id: 0, name: "" };

// The bar above the Find window's tabs, as ZK's: Saved Query, its Save button, and History, which
// finds only records created in the last year, month, week or day.
const DefaultFindToolbar = ({ className, queries, queryId, onQuerySelect, canSave, onSave, history, onHistoryChange, ...rest }: FindToolbarProps) => {
    const queryInput = useId();
    const historyInput = useId();
    const options = [NONE, ...queries];
    return (
        <IToolbar {...rest} className={"findToolbar" + (className ? " " + className : "")}>
            <label htmlFor={queryInput}>{t("Saved Query")}</label>
            <ISelector id={queryInput} className="findToolbar-query" options={options}
                       selectedIndex={Math.max(0, options.findIndex((option) => option.id === queryId))}
                       optionToString={(option) => (option as typeof NONE).name}
                       onSelect={(option) => onQuerySelect((option as typeof NONE).id ? option as UserQuery : undefined)} />
            <IToolbarButton title={t("Save query")} disabled={!canSave} onClick={onSave}><IIcon glyph={GLYPH.save} /></IToolbarButton>
            <label htmlFor={historyInput} className="findToolbar-historyLabel">{t("History")}</label>
            <ISelector id={historyInput} className="findToolbar-history" options={HISTORY_RANGES}
                       selectedIndex={HISTORY_RANGES.findIndex((range) => range.value === history)}
                       optionToString={(option) => (option as typeof HISTORY_RANGES[number]).name}
                       onSelect={(option) => onHistoryChange((option as typeof HISTORY_RANGES[number]).value)} />
        </IToolbar>
    );
}

const FindToolbar = (props: FindToolbarProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFindToolbar}
        props={props}
    />
}

FindToolbar.key = KEY;
FindToolbar.Default = DefaultFindToolbar;

export default FindToolbar;

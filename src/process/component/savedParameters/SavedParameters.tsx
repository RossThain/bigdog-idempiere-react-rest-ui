import './savedParameters.css'
import {useState, type ComponentProps} from "react";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ISelector from "../../../components/selector/ISelector";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import type {ProcessDefinition} from "../../../rest/types";
import type {StoredParameter, StoredReportOptions, StoredRun} from "../../../rest/processRuns";
import type {OfferedRun} from "../../domain/storedParameters";
import useSavedRuns from "../../domain/useSavedRuns";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "savedParameters" as const;

export interface SavedParametersProps extends ComponentProps<"div"> {
    definition: ProcessDefinition;
    // What is on the panel now, as it would be saved.
    options: StoredReportOptions;
    parameters: () => StoredParameter[];
    onApply: (run: StoredRun) => void;
}

// ZK's Saved Parameters, in the panel's bottom bar: choosing one, or one of the last runs, fills the
// parameters in; a name typed in saves them under it.
const DefaultSavedParameters = ({ className, definition, options, parameters, onApply, ...rest }: SavedParametersProps) => {
    const { runs, busy, error, save, remove } = useSavedRuns(definition);
    const [ name, setName ] = useState("");
    const chosen = runs.findIndex(({ label }) => label === name);
    const lastRun = runs[chosen]?.lastRun ?? false;
    const choose = (run: OfferedRun) => {
        setName(run.label);
        onApply(run);
    };
    const onDelete = () => void remove(runs[chosen]).then((removed) => { if(removed) setName(""); });
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            <label className={KEY + "-name"}>{t("Saved Parameters")}
                <ISelector className={KEY + "-list"} options={runs} optionToString={(run) => (run as OfferedRun).label} selectedIndex={chosen}
                           text={name} onTextChange={setName} onSelect={(run) => choose(run as OfferedRun)} />
            </label>
            <IToolbarButton title={t("Save")} disabled={busy || name.trim() === "" || lastRun} onClick={() => save(name.trim(), options, parameters())}>
                <IIcon glyph={GLYPH.save} />
            </IToolbarButton>
            <IToolbarButton title={t("Delete")} disabled={busy || chosen < 0 || lastRun} onClick={onDelete}>
                <IIcon glyph={GLYPH.minus} />
            </IToolbarButton>
            {error && <IErrorMessage>{error}</IErrorMessage>}
        </div>
    );
}

const SavedParameters = (props: SavedParametersProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultSavedParameters}
        props={props}
    />
}

SavedParameters.key = KEY;
SavedParameters.Default = DefaultSavedParameters;

export default SavedParameters;

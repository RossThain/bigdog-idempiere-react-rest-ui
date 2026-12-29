import './valuePreferenceDialog.css'
import {useState} from "react";
import idempiere from "idempiere-rest-client";
import IButton from "../../../components/button/IButton";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IInput from "../../../components/input/IInput";
import runEnvRequest from "../../../env/runEnvRequest";
import {deletePreference, savePreference} from "../../../rest/preferences";
import {DISPLAY_TYPE, type FieldDefinition, type RecordValue} from "../../../rest/types";
import DialogField from "../dialogField/DialogField";
import FieldDialog from "../fieldDialog/FieldDialog";
import {contextText, formatValue} from "../../domain/fieldValue";
import plainField from "../../domain/plainField";
import {mayChange, preferenceExplanation, preferenceValue, startLevels, type PreferenceLevels} from "../../domain/valuePreference";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "valuePreferenceDialog" as const;

export interface ValuePreferenceDialogProps {
    field: FieldDefinition;
    value: RecordValue;
    // The role's Preference Level: "C", "O" or "U".
    preferenceType: string;
    clientId: number;
    // The record's.
    organizationId: number;
    userId: number;
    // None for a process opened from the menu.
    windowId?: number;
    // The process, when the field is one of its parameters.
    processId?: number;
    locale?: string;
    // Saved or deleted, and what to say of it.
    onDone: (text: string, error: boolean) => void;
    onClose: () => void;
}

const LEVELS: [keyof PreferenceLevels, string][] = [["organization", "Organization"], ["user", "User"], ["window", "Window"], ["process", "Process"]];
const label = (index: number, name: string) => plainField(index, name, name, DISPLAY_TYPE.string);

// ZK's Value Preference: keeps the field's value as what new records start with, for this user or window
// or for all, as far as the role may.
const DefaultValuePreferenceDialog = ({ field, value, preferenceType, clientId, organizationId, userId, windowId, processId, locale, onDone, onClose }: ValuePreferenceDialogProps) => {
    const [ levels, setLevels ] = useState(() => ({ ...startLevels(preferenceType), window: windowId !== undefined }));
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    const place: Partial<Record<keyof PreferenceLevels, number>> = { window: windowId, process: processId };
    const offered = LEVELS.filter(([ level ]) => !(level in place) || place[level] !== undefined);
    const changeable = mayChange(preferenceType);
    const scope = { clientId, attribute: field.columnName, organizationId: levels.organization ? organizationId : 0,
        userId: levels.user ? userId : undefined, windowId: levels.window ? windowId : undefined,
        processId: processId === undefined ? undefined : levels.process ? processId : null };
    const run = (work: () => Promise<void>) => {
        setBusy(true);
        setError(undefined);
        work().catch((e: unknown) => {
            setError(idempiere.restError(e).message);
            setBusy(false);
        });
    };
    const save = () => run(async () => {
        const stored = preferenceValue(field, value);
        if(stored === undefined) return onDone("Preference Value NOT set", true);
        await runEnvRequest((authToken) => savePreference(authToken, scope, stored));
        // The server reads a window's preferences as a user logs in; a process's are read as it opens.
        onDone(processId === undefined ? "Preference Value set. New records follow it from the next login." : "Preference Value set", false);
    });
    const remove = () => run(async () => {
        const count = await runEnvRequest((authToken) => deletePreference(authToken, scope));
        if(count === 0) onDone("Preference Value NOT found", true);
        else onDone(processId === undefined ? "Preference Value deleted. New records follow it until the next login." : "Preference Value deleted", false);
    });
    return (
        <FieldDialog className={KEY} title={t("Value Preference {0}", field.name)} error={error} busy={busy} onOk={save} onClose={onClose}
                     buttons={<IDialogButton buttonType={IButton.type.Muted} title={t("Delete")} aria-label={t("Delete")} disabled={busy} onClick={remove}>
                         <IIcon glyph={GLYPH.trash} />
                     </IDialogButton>}>
            <DialogField field={label(1, "Attribute")}>
                <div className={KEY + "-attribute"}>
                    <IInput className="fieldEditor" aria-label={t("Attribute")} readOnly value={field.name} />
                    <IInput className="fieldEditor" aria-label={t("Column")} readOnly value={field.columnName} />
                </div>
            </DialogField>
            <DialogField field={label(2, "Id")}>
                <IInput className="fieldEditor" aria-label={t("Id")} readOnly value={contextText(value)} />
            </DialogField>
            <DialogField field={label(3, "Value")}>
                <IInput className="fieldEditor" aria-label={t("Value")} readOnly value={formatValue(field, value, locale)} />
            </DialogField>
            <DialogField field={label(4, "For level")}>
                <div className={KEY + "-levels"}>
                    <label><ICheckBox isChecked disabled /> {t("Tenant")}</label>
                    {offered.map(([ level, name ]) =>
                        <label key={level}>
                            <ICheckBox isChecked={levels[level]} disabled={busy || !changeable[level]}
                                       onCheckChanged={(checked) => setLevels({ ...levels, [level]: checked })} /> {name}
                        </label>)}
                </div>
            </DialogField>
            <div className={KEY + "-explanation"}>{preferenceExplanation(levels, processId !== undefined)}</div>
        </FieldDialog>
    );
}

const ValuePreferenceDialog = (props: ValuePreferenceDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultValuePreferenceDialog}
        props={props}
    />
}

ValuePreferenceDialog.key = KEY;
ValuePreferenceDialog.Default = DefaultValuePreferenceDialog;

export default ValuePreferenceDialog;

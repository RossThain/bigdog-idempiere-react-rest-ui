import './customizeDialog.css'
import {useEffect, useId, useRef, useState, type KeyboardEvent} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IButton from "../../../components/button/IButton";
import IDialog from "../../../components/dialog/IDialog";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IIcon from "../../../components/icon/IIcon";
import ISelector from "../../../components/selector/ISelector";
import {GLYPH} from "../../../components/icon/glyphs";
import type {FieldDefinition} from "../../../rest/types";
import type {GridLayout} from "../../../windowKit/domain/gridLayout";
import ChoiceLists from "../../../windowKit/component/choiceLists/ChoiceLists";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "customizeDialog" as const;

export interface CustomizeDialogProps {
    // Every field that can be a column.
    fields: FieldDefinition[];
    // The columns shown now, in order, and how wide each is.
    shown: number[];
    widths: Record<number, number>;
    layout?: GridLayout;
    // The Quick Form's: its columns are only put in order.
    quickForm?: boolean;
    onSave: (layout: GridLayout) => void;
    onClose: () => void;
}

const MODES: { label: string; mode?: GridLayout["mode"] }[] = [{ label: "" }, { label: "Yes", mode: "grid" }, { label: "No", mode: "form" }];

// ZK's Customize (CustomizeGridViewPanel): which columns a tab's grid shows, in what order, and how
// the tab opens. Reset takes every column out; saved so, the grid goes back to the dictionary's.
const DefaultCustomizeDialog = ({ fields, shown, widths, layout, quickForm, onSave, onClose }: CustomizeDialogProps) => {
    const [ chosen, setChosen ] = useState(() => shown.filter((id) => fields.some((field) => field.id === id)));
    const [ saveWidths, setSaveWidths ] = useState(layout?.widths !== undefined);
    const [ modeIndex, setModeIndex ] = useState(() => Math.max(MODES.findIndex(({ mode }) => mode === layout?.mode), 0));
    const [ hideEmpty, setHideEmpty ] = useState(layout?.hideEmpty ?? false);
    const modeInput = useId();
    // It takes the focus, and so the keys, from the window under it.
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => dialog.current?.focus(), []);

    const save = () => onSave({
        fieldIds: chosen,
        widths: saveWidths ? Object.fromEntries(chosen.flatMap((id) => widths[id] ? [[id, widths[id]]] : [])) : undefined,
        mode: quickForm ? undefined : MODES[modeIndex].mode,
        hideEmpty: !quickForm && hideEmpty,
    });
    const onKeyDown = (event: KeyboardEvent) => {
        // The window under it has keys of its own.
        event.stopPropagation();
        if(event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    return (
        <IOverlay>
            <IDialog fillsPhone ref={dialog} tabIndex={-1} role="dialog" aria-label={t("Customize")} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading>{t("Customize")}</IDialogHeading>
                <div className={KEY + "-lists"}>
                    <ChoiceLists availableTitle={t("Available Choices")} chosenTitle={t("Selected")} items={fields} chosen={chosen} onChosenChange={setChosen}
                                 orderOnly={quickForm} />
                </div>
                <div className={KEY + "-options"}>
                    <label className={KEY + "-option"}>
                        <ICheckBox isChecked={saveWidths} onCheckChanged={setSaveWidths} />
                        {t("Save Column Width")}
                    </label>
                    {!quickForm && <>
                        <span className={KEY + "-option"}>
                            <label htmlFor={modeInput}>{t("Open in Grid Mode")}</label>
                            <ISelector id={modeInput} options={MODES} selectedIndex={modeIndex}
                                       optionToString={(option) => t((option as typeof MODES[number]).label)}
                                       onSelect={(_, index) => setModeIndex(index)} />
                        </span>
                        <label className={KEY + "-option"}>
                            <ICheckBox isChecked={hideEmpty} onCheckChanged={setHideEmpty} />
                            {t("Auto Hide Empty Column")}
                        </label>
                    </>}
                    <span className={KEY + "-note"}>{t("Saved for you in this browser only.")}</span>
                </div>
                <IDialogFooter>
                    <IConfirmPanel onOk={save} onCancel={onClose}>
                        <IDialogButton buttonType={IButton.type.Muted} title={t("Reset")} aria-label={t("Reset")}
                                       onClick={() => { setChosen(quickForm ? fields.map((field) => field.id) : []); }}>
                            <IIcon glyph={GLYPH.undo} />
                        </IDialogButton>
                    </IConfirmPanel>
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const CustomizeDialog = (props: CustomizeDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultCustomizeDialog}
        props={props}
    />
}

CustomizeDialog.key = KEY;
CustomizeDialog.Default = DefaultCustomizeDialog;

export default CustomizeDialog;

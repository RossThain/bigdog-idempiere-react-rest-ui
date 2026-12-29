import './exportDialog.css'
import {useEffect, useId, useRef, useState} from "react";
import idempiere from "idempiere-rest-client";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ISelector from "../../../components/selector/ISelector";
import type {TabDefinition} from "../../../rest/types";
import exportTab, {EXPORT_TYPES, exportableTabs, type ExportSource} from "../../domain/exportTab";
import saveFile from "../../../windowKit/domain/saveFile";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "exportDialog" as const;

export interface ExportDialogProps {
    source: ExportSource;
    // The detail tabs shown under the exported one, and the one open: chosen to start with, as ZK's.
    details: TabDefinition[];
    selectedDetailId?: number;
    locale?: string;
    onClose: () => void;
}

const DefaultExportDialog = ({ source, details, selectedDetailId, locale, onClose }: ExportDialogProps) => {
    const [ typeIndex, setTypeIndex ] = useState(0);
    const [ currentOnly, setCurrentOnly ] = useState(true);
    const [ chosen, setChosen ] = useState<number[]>(selectedDetailId === undefined ? [] : [selectedDetailId]);
    const [ exporting, setExporting ] = useState(false);
    const [ error, setError ] = useState<string>();
    const typeInput = useId();
    // Closed while it was reading: its file isn't saved.
    const closed = useRef(false);
    useEffect(() => {
        closed.current = false;
        return () => { closed.current = true; };
    }, []);

    const { extension } = EXPORT_TYPES[typeIndex];
    const choices = extension === "csv" ? exportableTabs(details) : [];

    const save = () => {
        setExporting(true);
        setError(undefined);
        exportTab(source, extension, currentOnly, choices.filter((tab) => chosen.includes(tab.id)), locale)
            .then((file) => {
                if(closed.current) return;
                saveFile(file.name, file.content);
                onClose();
            })
            .catch((e: unknown) => {
                setExporting(false);
                setError(idempiere.restError(e).message);
            });
    };

    return (
        <IOverlay>
            <IDialog role="dialog" aria-label={t("Export")} className={KEY}>
                <IDialogHeading>{t("Export:")} {source.tab.name}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    <div className={KEY + "-type"}>
                        <label htmlFor={typeInput}>{t("Files of Type:")}</label>
                        <ISelector id={typeInput} options={[...EXPORT_TYPES]} selectedIndex={typeIndex} disabled={exporting}
                                   optionToString={(type) => t((type as typeof EXPORT_TYPES[number]).label)}
                                   onSelect={(_, index) => setTypeIndex(index)} />
                    </div>
                    <label className={KEY + "-choice"}>
                        <ICheckBox isChecked={currentOnly} disabled={exporting} onCheckChanged={setCurrentOnly} />
                        {t("Export current row only?")}
                    </label>
                    {choices.length > 0 && <div>{t("Select tab to export")}</div>}
                    {choices.map((tab) =>
                        <label key={tab.id} className={KEY + "-choice"}>
                            <ICheckBox isChecked={chosen.includes(tab.id)} disabled={exporting}
                                       onCheckChanged={(checked) => setChosen(checked ? [...chosen, tab.id] : chosen.filter((id) => id !== tab.id))} />
                            {tab.name}
                        </label>)}
                    {exporting && <div role="status">{t("Exporting…")}</div>}
                    {error && <IErrorMessage>{error}</IErrorMessage>}
                </IDialogContent>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={exporting} onOk={save} onCancel={onClose} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const ExportDialog = (props: ExportDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultExportDialog}
        props={props}
    />
}

ExportDialog.key = KEY;
ExportDialog.Default = DefaultExportDialog;

export default ExportDialog;

import './reportCustomizeDialog.css'
import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import IButton from "../../../components/button/IButton";
import IContextMenu, {type IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ITab from "../../../components/tab/ITab";
import ITabBox from "../../../components/tab/ITabBox";
import ITabList from "../../../components/tab/ITabList";
import ITabPanel from "../../../components/tab/ITabPanel";
import {CTX} from "../../../env/context";
import runEnvRequest from "../../../env/runEnvRequest";
import {useContextValue} from "../../../env/useEnv";
import {getPrintFormat, printFormatChanges, printFormatChoices, savePrintFormatChanges, type PrintFormat, type PrintFormatChoices} from "../../../rest/printFormats";
import ChoiceLists from "../../../windowKit/component/choiceLists/ChoiceLists";
import FieldDialog from "../../../windowKit/component/fieldDialog/FieldDialog";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "reportCustomizeDialog" as const;

export interface ReportCustomizeDialogProps {
    printFormatId: number;
    // The print format was changed: the report is to run again.
    onSaved: () => void;
    onClose: () => void;
}

// Changes a report's print format, as ZK's Customize Report: which columns it prints, and what it is sorted by. A
// right click on a column it is sorted by, or the button over them, turns its order round.
const DefaultReportCustomizeDialog = ({ printFormatId, onSaved, onClose }: ReportCustomizeDialogProps) => {
    const clientId = Number(useContextValue(CTX.clientId));
    const [ format, setFormat ] = useState<PrintFormat>();
    const [ choices, setChoices ] = useState<PrintFormatChoices>({ printed: [], ordered: [], descending: [] });
    const [ sorting, setSorting ] = useState(false);
    const [ menu, setMenu ] = useState<{ id: number; at: IContextMenuPoint }>();
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    useEffect(() => {
        let left = false;
        runEnvRequest((authToken) => getPrintFormat(authToken, printFormatId, clientId)).then((read) => {
            if(left) return;
            setFormat(read);
            setChoices(printFormatChoices(read.items));
        }).catch((e: unknown) => { if(!left) setError(idempiere.restError(e).message); });
        return () => { left = true; };
    }, [printFormatId, clientId]);
    const save = () => {
        if(!format) return;
        const changes = printFormatChanges(format.items, choices);
        if(changes.length === 0) return onClose();
        setBusy(true);
        runEnvRequest((authToken) => savePrintFormatChanges(authToken, changes)).then(onSaved)
            .catch((e: unknown) => setError(idempiere.restError(e).message)).finally(() => setBusy(false));
    };
    const turn = (ids: number[]) => setChoices({ ...choices,
        descending: [...choices.descending.filter((id) => !ids.includes(id)), ...ids.filter((id) => !choices.descending.includes(id))] });
    const isDescending = (id: number) => choices.descending.includes(id);
    const items = format?.items ?? [];
    return (
        <FieldDialog className={KEY} title={format ? `${t("Customize Report:")} ${format.name}` : t("Customize Report")} error={error} busy={busy}
                     okDisabled={!format || format.locked} onOk={save} onClose={onClose}>
            {!format && !error && <WindowLoading />}
            {format?.locked && <p className={KEY + "-note"}>{t("This print format belongs to System, so it can only be looked at.")}</p>}
            {format &&
                <ITabBox className={KEY + "-tabs"}>
                    <ITabList>
                        <ITab selected={!sorting} onTabSelect={() => setSorting(false)}>{t("Display Fields")}</ITab>
                        <ITab selected={sorting} onTabSelect={() => setSorting(true)}>{t("Sort Criteria")}</ITab>
                    </ITabList>
                    <ITabPanel hidden={sorting}>
                        <ChoiceLists chosenTitle={t("Selected")} items={items} chosen={choices.printed} readOnly={format.locked}
                                     onChosenChange={(printed) => setChoices({ ...choices, printed })} />
                    </ITabPanel>
                    <ITabPanel hidden={!sorting}>
                        <ChoiceLists chosenTitle={t("Order by")} readOnly={format.locked} chosen={choices.ordered}
                                     items={items.map((item) => choices.ordered.includes(item.id)
                                         ? { ...item, name: `${item.name} (${isDescending(item.id) ? t("Descending") : t("Ascending")})` } : item)}
                                     onChosenChange={(ordered) => setChoices({ ...choices, ordered })}
                                     onChosenMenu={(id, at) => setMenu({ id, at })}
                                     chosenButtons={(selected) =>
                                         <IDialogButton buttonType={IButton.type.Muted} title={t("Turn the order round")} aria-label={t("Turn the order round")}
                                                        disabled={format.locked || selected.length === 0} onClick={() => turn(selected)}>
                                             <IIcon glyph={GLYPH.unSort} />
                                         </IDialogButton>} />
                    </ITabPanel>
                </ITabBox>}
            {menu && <IContextMenu at={menu.at} onClose={() => setMenu(undefined)} items={[{ key: "turn", onClick: () => turn([menu.id]),
                label: isDescending(menu.id) ? t("Descending -> Ascending") : t("Ascending -> Descending") }]} />}
        </FieldDialog>
    );
}

const ReportCustomizeDialog = (props: ReportCustomizeDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultReportCustomizeDialog}
        props={props}
    />
}

ReportCustomizeDialog.key = KEY;
ReportCustomizeDialog.Default = DefaultReportCustomizeDialog;

export default ReportCustomizeDialog;

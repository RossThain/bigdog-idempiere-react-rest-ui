import './gadgetsDialog.css'
import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../../env/runEnvRequest";
import {getGadgetChoices, saveGadgetChoices, type GadgetChoices} from "../../../rest/gadgetPreferences";
import ChoiceLists from "../../../windowKit/component/choiceLists/ChoiceLists";
import FieldDialog from "../../../windowKit/component/fieldDialog/FieldDialog";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import useDashboard from "../../domain/useDashboard";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "gadgetsDialog" as const;

export interface GadgetsDialogProps {
    onClose: () => void;
}

// ZK's Manage Gadgets (WGadgets): which of the gadgets the role may see are on the user's dashboard.
const DefaultGadgetsDialog = ({ onClose }: GadgetsDialogProps) => {
    const session = useDashboard((state) => state.session);
    const dashboard = useDashboard((state) => state.dashboard);
    const reload = useDashboard((state) => state.reload);
    const [ choices, setChoices ] = useState<GadgetChoices>();
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    useEffect(() => {
        if(!session || !dashboard) return;
        let left = false;
        runEnvRequest((authToken) => getGadgetChoices(authToken, session, [...new Set(dashboard.gadgets.map(({ content }) => content.id))]))
            .then((read) => { if(!left) setChoices(read); })
            .catch((e: unknown) => { if(!left) setError(idempiere.restError(e).message); });
        return () => { left = true; };
    }, [session, dashboard]);
    const save = () => {
        if(!session || !choices) return;
        setBusy(true);
        runEnvRequest((authToken) => saveGadgetChoices(authToken, session, choices.items.map(({ id }) => id), choices.chosen))
            .then(() => { reload(); onClose(); })
            .catch((e: unknown) => { setError(idempiere.restError(e).message); setBusy(false); });
    };
    return (
        <FieldDialog className={KEY} title={t("Dashboard Gadgets")} error={error} busy={busy} okDisabled={!choices} onOk={save} onClose={onClose}>
            {!choices && !error && <WindowLoading />}
            {choices && <ChoiceLists unordered chosenTitle={t("Show")} items={choices.items} chosen={choices.chosen} readOnly={busy}
                                     onChosenChange={(chosen) => setChoices({ ...choices, chosen })} />}
        </FieldDialog>
    );
}

const GadgetsDialog = (props: GadgetsDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultGadgetsDialog}
        props={props}
    />
}

GadgetsDialog.key = KEY;
GadgetsDialog.Default = DefaultGadgetsDialog;

export default GadgetsDialog;

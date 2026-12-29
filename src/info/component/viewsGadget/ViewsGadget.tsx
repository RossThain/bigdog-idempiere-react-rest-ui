import './viewsGadget.css'
import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../../env/runEnvRequest";
import {type DashboardInfoWindow, getDashboardInfoWindows} from "../../../rest/info";
import {MENU_ACTION} from "../../../rest/types";
import type {GadgetProps} from "../../../registry/gadgets";
import {useOpenEntry} from "../../../registry/openers";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH, zkIconGlyph} from "../../../components/icon/glyphs";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "viewsGadget" as const;

export interface ViewsGadgetProps extends GadgetProps {
    className?: string;
}

// ZK's Views gadget (`DPViews`, /zul/views.zul): a link to each info window shown in the
// dashboard, opening it in a tab. ZK's Account Info and Schedule Info links open ZK screens, so
// they aren't here.
const DefaultViewsGadget = ({ className }: ViewsGadgetProps) => {
    const openEntry = useOpenEntry();
    const [ windows, setWindows ] = useState<DashboardInfoWindow[]>();
    const [ error, setError ] = useState<string>();

    useEffect(() => {
        let cancelled = false;
        runEnvRequest(getDashboardInfoWindows)
            .then((read) => { if(!cancelled) setWindows(read); })
            .catch((e: unknown) => {
                if(cancelled) return;
                const shown = idempiere.restError(e);
                setError(shown.message || shown.title);
            });
        return () => { cancelled = true; };
    }, []);

    return (
        <div className={KEY + (className ? " " + className : "")}>
            {error && <IErrorMessage>{error}</IErrorMessage>}
            {windows?.length === 0 && <p className="viewsGadget-message">{t("No info windows.")}</p>}
            {windows?.map((window) =>
                <button key={window.id} type="button" className="viewsGadget-link"
                        onClick={() => openEntry?.({ id: 0, name: window.name, action: MENU_ACTION.info,
                            targetId: window.id, isSOTrx: true, children: [] })}>
                    <IIcon className="viewsGadget-icon" glyph={zkIconGlyph(window.imageUrl, GLYPH.info)} />{window.name}
                </button>)}
        </div>
    )
}

const ViewsGadget = (props: ViewsGadgetProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultViewsGadget}
        props={props}
    />
}

ViewsGadget.key = KEY;
ViewsGadget.Default = DefaultViewsGadget;

export default ViewsGadget;

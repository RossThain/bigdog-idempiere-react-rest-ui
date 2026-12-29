import './recentItemsGadget.css'
import {useEffect} from "react";
import type {GadgetProps} from "../../../registry/gadgets";
import useZoom from "../../../windowKit/domain/useZoom";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import useRecentItems from "../../domain/useRecentItems";
import {t} from "../../../registry/translate";

const KEY = "recentItemsGadget" as const;

export interface RecentItemsGadgetProps extends GadgetProps {
    className?: string;
}

// ZK's Recent Items gadget (`DPRecentItems`, /zul/recentItems.zul): the records the user last
// changed, each a link opening its window at it, then a refresh button. ZK's trash, which an item
// is dragged to, isn't here.
const DefaultRecentItemsGadget = ({ className }: RecentItemsGadgetProps) => {
    const zoom = useZoom();
    const items = useRecentItems((state) => state.items);
    const error = useRecentItems((state) => state.error);
    const refresh = useRecentItems((state) => state.refresh);
    useEffect(refresh, [refresh]);

    return (
        <div className={KEY + (className ? " " + className : "")}>
            {error && <IErrorMessage>{error}</IErrorMessage>}
            {items?.length === 0 && <p className="recentItemsGadget-message">{t("No recent items.")}</p>}
            {items?.map((item) =>
                <button key={item.id} type="button" className="recentItemsGadget-item" title={item.label}
                        onClick={() => void zoom({ tableId: item.tableId, recordId: () => item.recordId,
                            windowId: item.windowId, isSOTrx: item.isSOTrx })}>
                    <IIcon glyph={GLYPH.window} /> {item.label}
                </button>)}
            <button type="button" className="recentItemsGadget-refresh" title={t("Refresh")} aria-label={t("Refresh")} onClick={refresh}>
                <IIcon glyph={GLYPH.refresh} />
            </button>
        </div>
    )
}

const RecentItemsGadget = (props: RecentItemsGadgetProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecentItemsGadget}
        props={props}
    />
}

RecentItemsGadget.key = KEY;
RecentItemsGadget.Default = DefaultRecentItemsGadget;

export default RecentItemsGadget;

import './infoFooter.css'
import type {ComponentProps} from "react";
import IButton from "../../../components/button/IButton";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IPanelButtons from "../../../components/panel/IPanelButtons";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "infoFooter" as const;

export interface InfoFooterProps extends Omit<ComponentProps<"div">, "onReset"> {
    // Nothing can be pressed but Cancel: not loaded yet, or searching.
    disabled: boolean;
    onSearch: () => void;
    onReset: () => void;
    // Those not given aren't shown.
    onHistory?: () => void;
    historyDisabled?: boolean;
    onZoom?: () => void;
    zoomDisabled?: boolean;
    onNew?: () => void;
    onExport?: () => void;
    exportDisabled?: boolean;
    // Where records are picked: how many are shown and ticked, and ticking them all or none.
    selection?: { rowCount: number; checkedCount: number; onSelectAll: () => void; onDeselectAll: () => void };
    onOk?: () => void;
    okDisabled?: boolean;
    onCancel?: () => void;
}

// An info window's buttons under its results, as ZK's (InfoPanel.init, InfoWindow.initExport): icons
// named by their tooltips, with OK and Cancel on the right.
const DefaultInfoFooter = ({ className, disabled, onSearch, onReset, onHistory, historyDisabled, onZoom, zoomDisabled, onNew, onExport,
                               exportDisabled, selection, onOk, okDisabled, onCancel, ...rest }: InfoFooterProps) => {
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            <IPanelButtons>
                <IButton buttonType={IButton.type.Primary} title={t("ReQuery")} aria-label={t("ReQuery")}
                         disabled={disabled} onClick={onSearch}>
                    <IIcon glyph={GLYPH.refresh} />
                </IButton>
                {onHistory &&
                    <IButton buttonType={IButton.type.Primary} title={t("History Records")} aria-label={t("History Records")}
                             disabled={disabled || historyDisabled} onClick={onHistory}>
                        <IIcon glyph={GLYPH.history} />
                    </IButton>}
                {onZoom &&
                    <IButton buttonType={IButton.type.Primary} title={t("Zoom")} aria-label={t("Zoom")}
                             disabled={disabled || zoomDisabled} onClick={onZoom}>
                        <IIcon glyph={GLYPH.zoom} />
                    </IButton>}
                <IButton buttonType={IButton.type.Primary} title={t("Reset")} aria-label={t("Reset")}
                         disabled={disabled} onClick={onReset}>
                    <IIcon glyph={GLYPH.undo} />
                </IButton>
                {onNew &&
                    <IButton buttonType={IButton.type.Primary} title={t("New Record")} aria-label={t("New Record")}
                             disabled={disabled} onClick={onNew}>
                        <IIcon glyph={GLYPH.add} />
                    </IButton>}
                {selection && <>
                    <IButton buttonType={IButton.type.Primary} title={t("Select All")} aria-label={t("Select All")}
                             disabled={selection.rowCount === 0 || selection.checkedCount === selection.rowCount} onClick={selection.onSelectAll}>
                        <IIcon glyph={GLYPH.selectAll} />
                    </IButton>
                    <IButton buttonType={IButton.type.Primary} title={t("Deselect All")} aria-label={t("Deselect All")}
                             disabled={selection.checkedCount === 0} onClick={selection.onDeselectAll}>
                        <IIcon glyph={GLYPH.selectAll} />
                    </IButton>
                </>}
                {onExport &&
                    <IButton buttonType={IButton.type.Primary} title={t("Export")} aria-label={t("Export")}
                             disabled={disabled || exportDisabled} onClick={onExport}>
                        <IIcon glyph={GLYPH.export} />
                    </IButton>}
            </IPanelButtons>
            <IConfirmPanel onOk={onOk} okDisabled={okDisabled} onCancel={onCancel} />
        </div>
    )
}

const InfoFooter = (props: InfoFooterProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultInfoFooter}
        props={props}
    />
}

InfoFooter.key = KEY;
InfoFooter.Default = DefaultInfoFooter;

export default InfoFooter;

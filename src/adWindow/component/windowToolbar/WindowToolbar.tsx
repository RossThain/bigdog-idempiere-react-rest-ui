import type {ComponentProps, ReactNode} from "react";
import IToolbar from "../../../components/toolbar/IToolbar";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import IToolbarMenu, {type IToolbarMenuItem} from "../../../components/toolbar/IToolbarMenu";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import {MEDIA, useMediaQuery} from "../../../theme/media";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import ProcessMenu, {type ProcessMenuItem} from "../processMenu/ProcessMenu";
import {t} from "../../../registry/translate";

const KEY = "windowToolbar" as const;

export interface WindowToolbarProps extends Omit<ComponentProps<"div">, "hidden"> {
    // The buttons kept from the role, by AD_ToolBarButton.ComponentName: left out.
    hidden?: ReadonlySet<string>;
    findOpen: boolean;
    // The saved query picker, left of Find, as ZK's.
    searchQuery?: ReactNode;
    // As ZK, Find stays pressed while the tab's records are limited (a query, or a transaction
    // window's current rows).
    filtered?: boolean;
    canGoUp: boolean;
    canGoDown: boolean;
    onToggleView: () => void;
    onToggleFind: () => void;
    onRefresh: () => void;
    onParent: () => void;
    onDetail: () => void;
    // Editing: what may be done to the shown record now.
    canNew: boolean;
    // Copy Record: a new record from the shown one.
    canCopy: boolean;
    canSave: boolean;
    canUndo: boolean;
    canDelete: boolean;
    onNew: () => void;
    onCopy: () => void;
    onSave: () => void;
    onUndo: () => void;
    onDelete: () => void;
    // Runs the tab's print process for the record; none when the tab has none.
    onPrint?: () => void;
    // Opens the record's attachment; none for a record not yet saved.
    onAttachment?: () => void;
    // The tab's buttons marked for the toolbar, in the Process menu as ZK's; none disables it (a new
    // record, or a tab with none).
    processItems?: ProcessMenuItem[];
    // The Label button, with its popup; none shows it disabled.
    label?: ReactNode;
    // Reads Zoom Across's menu when it opens; none disables it.
    loadZoomAcross?: () => Promise<IToolbarMenuItem[]>;
    // What each More button does; one with none is disabled.
    moreActions?: Partial<Record<MoreButton, () => void>>;
    // A More button that opens its own menu in the popup's place, as ZK's Requests and Archive.
    moreMenus?: Partial<Record<MoreButton, () => Promise<IToolbarMenuItem[]>>>;
}

// ZK's buttons with IsShowMore (AD_ToolBarButton's SeqNo), in the More popup, labelled by their
// AD_Message.
const MORE_BUTTONS = [
    ["Help", "Help", GLYPH.help],
    ["Chat", "Chat", GLYPH.chat],
    ["SaveCreate", "Save and Create New", GLYPH.saveCreate],
    ["PostIt", "Post-it", GLYPH.postIt],
    ["Archive", "Archived Documents/Reports", GLYPH.archive],
    ["Lock", "Private Record Lock", GLYPH.lock],
    ["AttributeForm", "AttributeForm", GLYPH.attributeForm],
    ["ActiveWorkflows", "Active Workflows", GLYPH.workflow],
    ["Requests", "Check Requests", GLYPH.request],
    ["Export", "Export", GLYPH.export],
    ["Customize", "Customize", GLYPH.customize],
    ["QuickForm", "Quick Form", GLYPH.quickForm],
    ["FileImport", "Import File Loader", GLYPH.fileImport],
    ["CSVImport", "CSV Import File Loader", GLYPH.csvImport],
] as const;

// A More button by its AD_ToolBarButton.ComponentName.
export type MoreButton = typeof MORE_BUTTONS[number][0];

// The window's toolbar, in ZK's order (AD_ToolBarButton's SeqNo): saved query, find, new, copy, save, delete, undo,
// refresh, grid or form, attachment, zoom across, report, process, print, parent and detail tab,
// label and more. The tab's own toolbar buttons are in the Process menu. Previous and next record are on the breadcrumb, as
// ZK's. The window page handles the keys shown in the titles, as ZK's.
// Where they don't all fit, the ones used less are in More instead.
// Not hooked up yet, shown disabled: report, label and the More buttons given no action.
const DefaultWindowToolbar = ({ hidden, findOpen, searchQuery, filtered, canGoUp, canGoDown, onToggleView,
                         onToggleFind, onRefresh, onParent, onDetail, canNew, canCopy, canSave, canUndo, canDelete,
                         onNew, onCopy, onSave, onUndo, onDelete, onPrint, onAttachment, processItems = [], loadZoomAcross, label, moreActions = {}, moreMenus = {}, ...rest }: WindowToolbarProps) => {
    const shows = (name: string) => !hidden?.has(name);
    const phone = useMediaQuery(MEDIA.phone);
    const short = useMediaQuery(MEDIA.shortToolbar);
    // What a short toolbar has no room for, first in the More menu.
    const moved = (key: string, label: string, glyph: Glyph, onClick?: () => void): IToolbarMenuItem =>
        ({ key, label: t(label), icon: <IIcon glyph={glyph} />, onClick });
    const movedItems: IToolbarMenuItem[] = short ? [
        moved("Copy", "Copy Record", GLYPH.copy, canCopy ? onCopy : undefined),
        moved("Delete", "Delete", GLYPH.minus, canDelete ? onDelete : undefined),
        moved("Attachment", "Attachment", GLYPH.paperclip, onAttachment),
        { ...moved("ZoomAcross", "Zoom Across", GLYPH.zoomIn), submenu: loadZoomAcross },
        moved("Print", "Print", GLYPH.print, onPrint),
        moved("ParentRecord", "Parent record", GLYPH.caretUp, canGoUp ? onParent : undefined),
        moved("DetailRecord", "Detail record", GLYPH.caretDown, canGoDown ? onDetail : undefined),
    ].filter(({ key }) => shows(key)) : [];
    return <IToolbar {...rest}>
        {/* A phone has no room for it: Find has the saved queries too. */}
        {!phone && shows("SearchQuery") && searchQuery}
        {shows("Find") && <IToolbarButton title={`${t("Find")} (Alt+F)`} pressed={findOpen || filtered} onClick={onToggleFind}><IIcon glyph={GLYPH.search} /></IToolbarButton>}
        {shows("New") && <IToolbarButton title={`${t("New")} (Alt+N)`} disabled={!canNew} onClick={onNew}><IIcon glyph={GLYPH.add} /></IToolbarButton>}
        {!short && shows("Copy") && <IToolbarButton title={`${t("Copy Record")} (Alt+C)`} disabled={!canCopy} onClick={onCopy}><IIcon glyph={GLYPH.copy} /></IToolbarButton>}
        {shows("Save") && <IToolbarButton title={`${t("Save")} (Alt+S)`} disabled={!canSave} onClick={onSave}><IIcon glyph={GLYPH.save} /></IToolbarButton>}
        {!short && shows("Delete") && <IToolbarButton title={`${t("Delete")} (Alt+D)`} disabled={!canDelete} onClick={onDelete}><IIcon glyph={GLYPH.minus} /></IToolbarButton>}
        {shows("Ignore") && <IToolbarButton title={`${t("Undo changes")} (Alt+Z)`} disabled={!canUndo} onClick={onUndo}><IIcon glyph={GLYPH.undo} /></IToolbarButton>}
        {shows("Refresh") && <IToolbarButton title={`${t("Refresh")} (Alt+E)`} onClick={onRefresh}><IIcon glyph={GLYPH.refresh} /></IToolbarButton>}
        {shows("Toggle") && <IToolbarButton title={`${t("Toggle grid/form")} (Alt+T)`} onClick={onToggleView}>
            <IIcon glyph={GLYPH.table} />
        </IToolbarButton>}
        {!short && <>
            {shows("Attachment") && <IToolbarButton title={t("Attachment")} disabled={!onAttachment} onClick={onAttachment}><IIcon glyph={GLYPH.paperclip} /></IToolbarButton>}
            {shows("ZoomAcross") && <IToolbarMenu title={t("Zoom Across")} icon={<IIcon glyph={GLYPH.zoomIn} />} loadItems={loadZoomAcross} />}
            {/* Not hooked up yet. */}
            {shows("Report") && <IToolbarButton title={t("Report")} disabled><IIcon glyph={GLYPH.report} /></IToolbarButton>}
        </>}
        {shows("Process") && <ProcessMenu items={processItems} />}
        {!short && <>
            {shows("Print") && <IToolbarButton title={`${t("Print")} (Alt+P)`} disabled={!onPrint} onClick={onPrint}><IIcon glyph={GLYPH.print} /></IToolbarButton>}
            {shows("ParentRecord") && <IToolbarButton title={`${t("Parent record")} (Alt+Up)`} disabled={!canGoUp} onClick={onParent}>
                <IIcon glyph={GLYPH.caretUp} />
            </IToolbarButton>}
            {shows("DetailRecord") && <IToolbarButton title={`${t("Detail record")} (Alt+Down)`} disabled={!canGoDown} onClick={onDetail}>
                <IIcon glyph={GLYPH.caretDown} />
            </IToolbarButton>}
        </>}
        {/* Not hooked up yet. */}
        {shows("Label") && (label ?? <IToolbarButton title={t("Label")} disabled><IIcon glyph={GLYPH.tag} /></IToolbarButton>)}
        {/* ZK's ShowMore: a popup of the IsShowMore buttons, lined up with the button's right edge. */}
        <IToolbarMenu title={t("More")} icon={<IIcon glyph={GLYPH.ellipsisV} />} items={[...movedItems, ...MORE_BUTTONS.filter(([key]) => shows(key)).map(([key, label, glyph]): IToolbarMenuItem =>
            ({ key, label: t(label), icon: <IIcon glyph={glyph} />, onClick: moreActions[key], submenu: moreMenus[key] }))]} align="end" />
    </IToolbar>;
}

const WindowToolbar = (props: WindowToolbarProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultWindowToolbar}
        props={props}
    />
}

WindowToolbar.key = KEY;
WindowToolbar.Default = DefaultWindowToolbar;

export default WindowToolbar;

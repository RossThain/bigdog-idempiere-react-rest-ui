import './detailPane.css'
import type {ComponentProps} from "react";
import ITabList from "../../../components/tab/ITabList";
import ITab from "../../../components/tab/ITab";
import IToolbar from "../../../components/toolbar/IToolbar";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import type {TabDefinition} from "../../../rest/types";
import type {TabRecords} from "../../../windowKit/domain/tabRecords";
import RecordGrid, {type RecordGridEditing} from "../../../windowKit/component/recordGrid/RecordGrid";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import DetailPaneBody from "../detailPaneBody/DetailPaneBody";
import RecordForm, {type RecordFormProps} from "../../../windowKit/component/recordForm/RecordForm";
import RecordNavigator, {type RecordNavigatorProps} from "../../../windowKit/component/recordNavigator/RecordNavigator";
import SortTab, {type SortTabProps} from "../sortTab/SortTab";
import ProcessMenu, {type ProcessMenuItem} from "../processMenu/ProcessMenu";
import {t} from "../../../registry/translate";

const KEY = "detailPane" as const;

export interface DetailPaneProps extends Omit<ComponentProps<"section">, "hidden"> {
    // The buttons kept from the role, by AD_ToolBarButton.ComponentName: left out.
    hidden?: ReadonlySet<string>;
    // The detail tabs of the shown tab, by index in the window.
    tabs: { index: number; tab: TabDefinition }[];
    selected?: number;
    records?: TabRecords;
    locale?: string;
    onTabSelect: (index: number) => void;
    onRowSelect: (row: number) => void;
    // Shows the selected detail tab in the main area, in form view when a row is given.
    onOpen: (row?: number) => void;
    // Told which rows are in view: see RecordGrid.
    onRowsSeen?: (first: number, last: number) => void;
    // The selected tab's record, edited in its grid; not given for a tab edited in the form.
    editing?: RecordGridEditing;
    canNew?: boolean;
    canSave?: boolean;
    canDelete?: boolean;
    onNew?: () => void;
    onSave?: () => void;
    onDelete?: () => void;
    // The ticked records' ids, and told them each time they change.
    checkedRecords?: number[];
    onCheckedRecordsChange?: (ids: number[]) => void;
    // The selected tab's toolbar buttons, for the Process menu.
    processItems?: ProcessMenuItem[];
    // The selected tab's record, when the pane shows it as a form rather than its grid.
    form?: RecordFormProps;
    // Moves through the selected tab's records while the form shows.
    navigator?: RecordNavigatorProps;
    // Opens the selected tab's Quick Form; none when it has none.
    onQuickForm?: () => void;
    // Customizes the selected tab's grid; none when it can't (a sort tab).
    onCustomize?: () => void;
    onColumnResize?: (fieldId: number, width: number) => void;
    // Switches the pane between the grid and the form; none when it can't (a sort tab).
    onToggle?: () => void;
    // The selected tab, when it puts records in order rather than showing them.
    sort?: SortTabProps;
    // The record above isn't saved yet: every button is disabled, as ZK's disableToolbar.
    disabled?: boolean;
}

// ZK's detail pane: the detail tabs of the shown record, a toolbar on its own line below them, and
// the selected tab's grid of records.
const DefaultDetailPane = ({ className, hidden, tabs, selected, records, locale, onTabSelect, onRowSelect, onOpen, onRowsSeen,
                      editing, canNew, canSave, canDelete, onNew, onSave, onDelete, checkedRecords, onCheckedRecordsChange,
                      processItems, form, navigator, onQuickForm, onCustomize, onColumnResize, onToggle, sort, disabled, ...rest }: DetailPaneProps) => {
    const shown = tabs.find((candidate) => candidate.index === selected);
    const shows = (name: string) => !hidden?.has(name);
    return (
        <section {...rest} className={"detailPane" + (className ? " " + className : "")}>
            <div className="detailPane-head">
                <ITabList>
                    {tabs.map(({ index, tab }) =>
                        <ITab key={index} selected={index === selected} title={tab.description}
                              onTabSelect={() => onTabSelect(index)}>
                            {tab.name}
                        </ITab>)}
                </ITabList>
            </div>
            <DetailPaneBody>
                <IToolbar className="detailPane-toolbar">
                    {/* ZK's detail pane buttons, in its order. Customize is
                        the grid's, so not while the form shows. */}
                    {shows("New") && <IToolbarButton title={t("New Record")} disabled={disabled || !canNew} onClick={onNew}>
                        <IIcon glyph={GLYPH.add} />
                    </IToolbarButton>}
                    {shows("Edit") && <IToolbarButton title={t("Edit Record")} disabled={disabled || !shown}
                                    // As ZK's Edit: the current record, in the form.
                                    onClick={() => onOpen(records && records.row >= 0 ? records.row : undefined)}>
                        <IIcon glyph={GLYPH.edit} />
                    </IToolbarButton>}
                    {shows("Delete") && <IToolbarButton title={t("Delete")} disabled={disabled || !canDelete} onClick={onDelete}>
                        <IIcon glyph={GLYPH.minus} />
                    </IToolbarButton>}
                    {shows("Save") && <IToolbarButton title={t("Save")} disabled={disabled || !canSave} onClick={onSave}>
                        <IIcon glyph={GLYPH.save} />
                    </IToolbarButton>}
                    {shows("Process") && <ProcessMenu items={disabled ? [] : processItems ?? []} />}
                    {shows("QuickForm") && <IToolbarButton title={t("Quick Form")} disabled={disabled || !onQuickForm} onClick={onQuickForm}>
                        <IIcon glyph={GLYPH.quickForm} />
                    </IToolbarButton>}
                    {shows("Customize") && <IToolbarButton title={t("Customize")} disabled={disabled || !shown || form !== undefined || !onCustomize} onClick={onCustomize}>
                        <IIcon glyph={GLYPH.customize} />
                    </IToolbarButton>}
                    {shows("Toggle") && <IToolbarButton title={t("Toggle")} disabled={disabled || !shown || !onToggle} onClick={onToggle}>
                        <IIcon glyph={GLYPH.table} />
                    </IToolbarButton>}
                    {checkedRecords && checkedRecords.length > 0 && !form && !sort && <span>{t("Selected {0} rows", checkedRecords.length)}</span>}
                    {navigator && form && !disabled && <RecordNavigator {...navigator} />}
                </IToolbar>
                {shown && form && !disabled && <RecordForm {...form} />}
                {shown && sort && !disabled && <SortTab key={`${shown.index}:${sort.parentId}`} {...sort} />}
                {shown && records && !sort && (!form || disabled) &&
                    <RecordGrid tab={shown.tab} records={records} locale={locale} onRowSelect={onRowSelect} editing={editing}
                                checkedRecords={checkedRecords} onCheckedRecordsChange={onCheckedRecordsChange} onRowsSeen={onRowsSeen} onColumnResize={onColumnResize}
                                onRowOpen={(row) => onOpen(row)} />}
            </DetailPaneBody>
        </section>
    )
}

const DetailPane = (props: DetailPaneProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultDetailPane}
        props={props}
    />
}

DetailPane.key = KEY;
DetailPane.Default = DefaultDetailPane;

export default DetailPane;

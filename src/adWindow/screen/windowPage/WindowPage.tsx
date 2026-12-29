import './windowPage.css'
import {createElement, useEffect, useRef, useState, type KeyboardEvent} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {useCloseTab, useOpenEntry, useOpener, type OpenerProps} from "../../../registry/openers";
import useWindowTitle from "../../domain/useWindowTitle";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IPaging from "../../../components/paging/IPaging";
import useEnv from "../../../env/useEnv";
import {contextString, CTX} from "../../../env/context";
import {DISPLAY_TYPE, MENU_ACTION, type FieldDefinition, type ProcessResult, type RecordValue, type TabDefinition} from "../../../rest/types";
import {contextText, toLocale} from "../../../windowKit/domain/fieldValue";
import {isTabDisplayed, isTabReadOnly, missingMandatory, tabFieldStates} from "../../domain/fieldState";
import {logicHolds, type FieldState} from "../../../windowKit/domain/fieldLogic";
import type {FindValues} from "../../domain/findFilter";
import type {AdvancedRow} from "../../domain/findAdvanced";
import type {RecordPage} from "../../../rest/windowRecords";
import type {TabRecords} from "../../../windowKit/domain/tabRecords";
import useWindow from "../../domain/useWindow";
import {recordContext, windowResolver} from "../../domain/windowContext";
import {childTabIndexes, isDirty, parentTabIndex, saveQuestion, tabChain} from "../../domain/windowState";
import WindowToolbar from "../../component/windowToolbar/WindowToolbar";
import type {ProcessMenuItem} from "../../component/processMenu/ProcessMenu";
import TabBreadcrumb from "../../../windowKit/component/tabBreadcrumb/TabBreadcrumb";
import FindDialog from "../../component/findDialog/FindDialog";
import {MEDIA, useMediaQuery} from "../../../theme/media";
import RecordDetailSwitch from "../../component/recordDetailSwitch/RecordDetailSwitch";
import ProcessLogDialog from "../../../process/component/processLogDialog/ProcessLogDialog";
import ProcessDialog from "../../../process/component/processDialog/ProcessDialog";
import SavedQuerySelector, {type SavedQuerySelectorProps} from "../../component/savedQuerySelector/SavedQuerySelector";
import {findFields} from "../../domain/findFilter";
import {advancedFilter} from "../../domain/findAdvanced";
import {withHistory} from "../../domain/savedQuery";
import RecordGrid from "../../../windowKit/component/recordGrid/RecordGrid";
import RecordForm from "../../../windowKit/component/recordForm/RecordForm";
import type {RecordGridEditing} from "../../../windowKit/component/recordGrid/RecordGrid";
import SortTab, {type SortTabProps} from "../../component/sortTab/SortTab";
import {useTabHelp} from "../../../registry/help";
import DetailPane from "../../component/detailPane/DetailPane";
import ConfirmDialog from "../../../windowKit/component/confirmDialog/ConfirmDialog";
import DocActionDialog from "../../component/docActionDialog/DocActionDialog";
import zoomAcrossMenu from "../../domain/zoomAcrossMenu";
import activeWorkflows from "../../domain/activeWorkflows";
import requestsMenu from "../../domain/requestsMenu";
import PostItDialog from "../../component/postItDialog/PostItDialog";
import ChatDialog from "../../component/chatDialog/ChatDialog";
import ArchiveDialog from "../../component/archiveDialog/ArchiveDialog";
import archiveMenu from "../../domain/archiveMenu";
import type {ArchiveEntry} from "../../../rest/archives";
import QuickForm, {type QuickFormProps} from "../../component/quickForm/QuickForm";
import {quickFormTab} from "../../domain/quickFormTab";
import CustomizeDialog from "../../component/customizeDialog/CustomizeDialog";
import {layoutKey, opensAsForm, resizeColumn, saveGridLayout, useGridLayouts} from "../../domain/gridLayouts";
import {choosableFields, customizedQuickForm, customizedTab, type GridLayout} from "../../../windowKit/domain/gridLayout";
import {gridColumnWidth} from "../../../windowKit/domain/gridColumnWidth";
import {gridFields} from "../../../windowKit/domain/tabLayout";
import ExportDialog from "../../component/exportDialog/ExportDialog";
import ImportDialog from "../../component/importDialog/ImportDialog";
import RecordAccessDialog from "../../component/recordAccessDialog/RecordAccessDialog";
import WindowFieldMenu from "../../component/windowFieldMenu/WindowFieldMenu";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import {fieldMenuEntries} from "../../../windowKit/domain/fieldMenu";
import RecordInfoDialog from "../../component/recordInfoDialog/RecordInfoDialog";
import {getPreferenceType} from "../../../rest/recordInfo";
import RecordAttributesDialog from "../../component/recordAttributesDialog/RecordAttributesDialog";
import lockMenu from "../../domain/lockMenu";
import useTableFeatures from "../../domain/useTableFeatures";
import useToolbarButtons from "../../domain/useToolbarButtons";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import useImportTemplates from "../../domain/useImportTemplates";
import runEnvRequest from "../../../env/runEnvRequest";
import {canExportTable} from "../../../rest/exportAccess";
import LabelPopup from "../../component/labelPopup/LabelPopup";
import HelpDialog from "../../component/helpDialog/HelpDialog";
import AttachmentDialog from "../../component/attachmentDialog/AttachmentDialog";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import WindowStatusLine from "../../../windowKit/component/windowStatusLine/WindowStatusLine";
import WindowStatusBar from "../../../windowKit/component/windowStatusBar/WindowStatusBar";
import IResizableDiv from "../../../components/resizableDiv/div/IResizableDiv";
import {useLookupZoom, useZoomableColumns} from "../../../windowKit/domain/useZoom";
import {t} from "../../../registry/translate";

const KEY = "windowPage" as const;

const NO_FIELDS: FieldDefinition[] = [];
// The detail pane's grid under a new record: no lines yet.
const NO_DETAIL_RECORDS: TabRecords = { page: null, query: {}, loading: false, row: -1 };

// A process opened over the window for its record: a button's, or the tab's print process.
interface ShownProcess {
    // The tab whose record it runs for: the shown one, or the detail pane's.
    tabIndex: number;
    processId: number;
    // Print: run at once when there is nothing to ask.
    autoStart?: boolean;
    // Shown as a page over the window, as print and reports are, rather than ZK's process dialog.
    asPage?: boolean;
    name: string;
    description?: string;
}

// What a window menu entry opens, or a zoom with the record to show: what every opener gets.
export interface WindowPageProps extends OpenerProps {}

// A window, laid out as ZK's: toolbar, breadcrumb, the shown tab as a grid or a
// form, and its detail tabs below.
const DefaultWindowPage = ({ entry, record: zoomedTo, newRecord, newValues, filter }: WindowPageProps) => {
    const loginContext = useEnv((state) => state.context);
    // The window opens with the sales or purchase side of its menu entry, as ZK sets IsSOTrx.
    const [ windowContext ] = useState(() => ({ IsSOTrx: entry.isSOTrx ? "Y" : "N" }));
    const [ zoom ] = useState(() => zoomedTo && { tableId: zoomedTo.tableId, id: zoomedTo.id });
    const model = useWindow(entry.targetId, windowContext, zoom, filter, newRecord);
    // Opened on a new record (ZK's "+" on a menu entry): once the window has loaded, a new record
    // in its first tab, if the role may add one there; else it opens as usual.
    const startedNew = useRef(!newRecord);
    useEffect(() => {
        const shown = model.view;
        if(startedNew.current || !shown || shown.busy) return;
        startedNew.current = true;
        const first = shown.state.definition.tabs[shown.current];
        if(first.insertRecord && !isTabReadOnly(shown.state, shown.current, loginContext)) model.newRecord(shown.current, false, newValues);
        else if(!first.highVolume) model.find(shown.current, filter);
    }, [model, loginContext, newValues, filter]);
    const touch = useMediaQuery(MEDIA.touch);
    const main = useRef<HTMLDivElement>(null);
    // The tab whose detail tabs were asked for, on a screen with no room for both.
    const [ detailsOver, setDetailsOver ] = useState<number>();
    // Undefined until the user opens or closes Find: then it shows while a high volume tab waits.
    const [ findChoice, setFindChoice ] = useState<boolean>();
    // What was last filled in Find, for each tab.
    const [ findValues, setFindValues ] = useState<Record<number, FindValues>>({});
    // And its Advanced tab's rows.
    const [ findRows, setFindRows ] = useState<Record<number, AdvancedRow[]>>({});
    // The saved query each tab was last found by, shown on the toolbar.
    const [ queryIds, setQueryIds ] = useState<Record<number, number | undefined>>({});
    // What a Delete asks about: the shown tab's or the detail tab's current record, or its ticked rows.
    const [ confirmingDelete, setConfirmingDelete ] = useState<{ tabIndex: number; ids?: number[] }>();
    // The rows ticked in each tab's grid, with the page they are in: a grid clears its ticks when
    // another page loads.
    const [ ticks, setTicks ] = useState<Record<number, { page: RecordPage | null; rows: number[] }>>({});
    const [ attachmentsOpen, setAttachmentsOpen ] = useState(false);
    const [ helpOpen, setHelpOpen ] = useState(false);
    // ZK's Post-it or Chat, open for the shown record.
    const [ noteOpen, setNoteOpen ] = useState<"postIt" | "chat">();
    // The archives the Archive menu chose to show.
    const [ archivesShown, setArchivesShown ] = useState<{ title: string, archives: ArchiveEntry[] }>();
    // The tab whose Quick Form is open, and whether closing it is asking about its changes.
    const [ quickFormIndex, setQuickFormIndex ] = useState<number>();
    const [ closingQuickForm, setClosingQuickForm ] = useState(false);
    // The tab whose grid, or Quick Form, is being customized.
    // A sort tab's changed order, saved by this.
    const [ sorter, setSorter ] = useState<() => Promise<boolean>>();
    const [ sortUndos, setSortUndos ] = useState(0);
    const [ customizing, setCustomizing ] = useState<{ tabIndex: number; quickForm: boolean }>();
    const gridLayouts = useGridLayouts();
    const [ exportOpen, setExportOpen ] = useState(false);
    // ZK's AttributeForm or Record Access Dialog, open for the shown record.
    const [ recordDialog, setRecordDialog ] = useState<"attributes" | "access">();
    // The tab whose record's info is shown, and whether the role may see its changes.
    const [ recordInfo, setRecordInfo ] = useState<{ tabIndex: number; showChanges: boolean }>();
    // The field whose right-click menu is open, or a dialog of it.
    const [ fieldMenu, setFieldMenu ] = useState<{ tabIndex: number; field: FieldDefinition; at: IContextMenuPoint }>();
    // The tab ZK's CSV Import is open for, by its AD_Tab_ID.
    const [ importingTab, setImportingTab ] = useState<number>();
    // The record (tab and id, or new) a save found mandatory fields empty in.
    const [ triedSave, setTriedSave ] = useState<string>();
    // The tab whose record a document action is being chosen for.
    const [ choosingDocAction, setChoosingDocAction ] = useState<number>();
    // The detail pane shows its record as a form, toggled from its grid, as ZK's Toggle.
    const [ detailForm, setDetailForm ] = useState(false);
    // Asking whether to save: the question's lines, and what to do with the answer.
    const [ askingToSave, setAskingToSave ] = useState<{ lines: string[]; answer: (yes: boolean) => void }>();
    // The process a button or Print opened, shown over the window.
    const [ shownProcess, setShownProcess ] = useState<ShownProcess>();
    // What the last process run from here logged, until its popup is closed.
    const [ processLog, setProcessLog ] = useState<{ title: string; result: ProcessResult }>();
    const processOpener = useOpener(MENU_ACTION.process);
    const zoomTo = useLookupZoom();
    const closeTab = useCloseTab();
    const openEntry = useOpenEntry();
    const locale = toLocale(contextString(loginContext, CTX.language));
    // The shell tab names the header record, as ZK's.
    useTabHelp("tab", model.view?.state.definition.tabs[model.view.current]);
    useWindowTitle(model.view, loginContext, sorter !== undefined);
    // The fields of the shown tab whose label zooms, for this role.
    const zoomable = useZoomableColumns(model.view?.state.definition.tabs[model.view.current].fields ?? NO_FIELDS);

    const importTemplates = useImportTemplates(model.view?.state.definition.tabs[model.view.current].id);

    const features = useTableFeatures(model.view?.state.definition.tabs[model.view.current].tableId);

    const toolbarButtons = useToolbarButtons(model.view?.state.definition);

    const { view } = model;
    if(model.loadError) return <div className="windowPage"><IErrorMessage>{model.loadError}</IErrorMessage></div>;
    if(!view) return <div className="windowPage"><WindowLoading /></div>;

    const { definition } = view.state;
    const current = view.current;
    const tab = definition.tabs[current];
    const records = view.records[current];
    const page = records.page;
    const record = page && records.row >= 0 ? page.records[records.row] : undefined;

    const details = childTabIndexes(definition, current)
        .filter((index) => isTabDisplayed(view.state, index, loginContext))
        .map((index) => ({ index, tab: definition.tabs[index] }));
    const parent = parentTabIndex(definition, current);
    const path = tabChain(definition, current).reverse().map((index) => ({ index, name: definition.tabs[index].name }));
    const position = page && record ? page.pageNo * page.pageSize + records.row + 1 : 0;
    const tabState = view.state.tabs[current];
    const isNew = tabState.isNew;
    const dirty = isDirty(tabState);
    const readOnly = isTabReadOnly(view.state, current, loginContext);
    // As ZK's DataStatusEvent: "+" while a new record is made, "*" while there are changes (a new
    // record always has), the current record's place of the total. A new record comes after the
    // record shown, one more in the total.
    const rowCount = page?.rowCount ?? 0;
    const status = isNew ? `[ +*${position + 1}/${rowCount + 1} ]`
        : page ? `[ ${dirty ? "*" : ""}${position}/${rowCount} ]` : undefined;
    const atFirst = !page || (page.pageNo === 0 && records.row <= 0);
    const atLast = !page || (page.pageNo >= page.pageCount - 1 && records.row >= page.records.length - 1);

    // Not when it opened on a new record.
    const waitingForFind = tab.highVolume && parent === undefined && !page && !records.loading && !newRecord && filter === undefined;
    const findOpen = findChoice ?? waitingForFind;

    // The detail tab's record, which its grid can edit.
    const detailIndex = view.detail;
    const detailTab = detailIndex !== undefined ? definition.tabs[detailIndex] : undefined;
    const detailState = detailIndex !== undefined ? view.state.tabs[detailIndex] : undefined;
    const detailChanged = detailState !== undefined && (isDirty(detailState) || detailState.isNew);
    // The tab with changes not saved, that moving off asks about: the shown one, else the detail's.
    const pending = dirty || isNew ? current : detailChanged ? detailIndex : undefined;

    // A tab with its grid as the user customized it, for what shows or exports the grid.
    const customized = (shown: TabDefinition) => {
        const key = layoutKey(shown.id);
        return customizedTab(shown, gridLayouts.layouts[key], gridLayouts.resized[key]);
    };
    const gridTab = customized(tab);
    const onColumnResize = (shown: TabDefinition, quick = false) => (fieldId: number, width: number) => resizeColumn(layoutKey(shown.id, quick), fieldId, width);

    const toggleView = () => model.setViewMode(view.view === "grid" ? "form" : "grid");
    const openDetail = (row?: number) => {
        if(detailIndex === undefined) return;
        const detail = detailIndex;
        // As ZK's: the detail record being edited goes to the main area with its changes.
        if(pending === detail) {
            model.openTab(detail, "form");
            return;
        }
        leave(() => {
            if(row !== undefined) model.selectRow(detail, row);
            model.openTab(detail, row !== undefined ? "form" : undefined);
        });
    };
    const hidden = toolbarButtons.hiddenIn(tab.id);
    const hiddenDetail = toolbarButtons.hiddenIn(detailTab?.id);
    const canNew = !hidden.has("New") && !readOnly && !tab.sortTab && tab.insertRecord && !view.busy;
    const canSave = !hidden.has("Save") && (dirty || isNew || (sorter !== undefined && tab.sortTab)) && !view.busy;
    // As ZK's: a saved record, in a tab the role may add to. Changes are saved first.
    const canCopy = !hidden.has("Copy") && !readOnly && !tab.sortTab && tab.insertRecord && !view.busy && !isNew && tabState.saved !== null;
    const copyRecord = () => leave(() => model.copyRecord(current));
    // ZK's Save and Create New: saves the record, if it has changes, then starts a new one.
    const saveCreate = () => {
        if(!dirty && !isNew) return leave(() => model.newRecord(current));
        save(undefined, current, true).then((saved) => { if(saved && tab.insertRecord && !readOnly) model.newRecord(current); });
    };
    const canUndo = !hidden.has("Ignore") && (dirty || isNew || (sorter !== undefined && tab.sortTab));
    // The saved records ticked in a tab's grid, by id.
    const tickedIds = (tabIndex: number | undefined): number[] => {
        if(tabIndex === undefined) return [];
        const tabTicks = ticks[tabIndex];
        const tabPage = view.records[tabIndex].page;
        if(!tabTicks || !tabPage || tabTicks.page !== tabPage) return [];
        return tabTicks.rows.flatMap((index) => tabPage.records[index] ? [tabPage.records[index].id] : []);
    };
    const onTicks = (tabIndex: number) => (rows: number[]) =>
        setTicks((value) => ({ ...value, [tabIndex]: { page: view.records[tabIndex].page, rows } }));
    // As ZK's: in a grid with rows ticked, Delete deletes them; else the current record.
    const mainTicked = view.view === "grid" ? tickedIds(current) : [];
    const canDelete = !hidden.has("Delete") && !readOnly && !tab.sortTab && !view.busy && !isNew && (tabState.saved !== null || mainTicked.length > 0);
    const askDelete = (tabIndex: number, ticked: number[]) =>
        setConfirmingDelete({ tabIndex, ids: ticked.length > 0 ? ticked : undefined });

    // A large table that hasn't been found in yet opens Find, rather than reading every record.
    const refresh = () => leave(() => {
        if(tab.highVolume && parent === undefined && !page) setFindChoice(true);
        else model.refresh(current);
    });

    // Mandatory fields left empty, named and marked once a save has been tried, until they are filled.
    const keyOf = (tabIndex: number) => {
        const state = view.state.tabs[tabIndex];
        return `${tabIndex}:${state.isNew ? "new" : state.saved?.id}`;
    };
    const missingIn = (tabIndex: number | undefined) => tabIndex !== undefined && triedSave === keyOf(tabIndex)
        ? missingMandatory(view.state, tabIndex, loginContext) : [];
    const missing = missingIn(current);
    const detailMissing = missingIn(detailIndex);
    // `navigating`: something is moving on from the record, rather than Save.
    const save = async (docAction?: string, tabIndex = current, navigating = false): Promise<boolean> => {
        const question = saveQuestion(view.state, tabIndex, navigating, contextString(loginContext, CTX.autoCommit) !== "N");
        if(question && !await new Promise<boolean>((answer) => setAskingToSave({ lines: question, answer }))) return false;
        const empty = missingMandatory(view.state, tabIndex, loginContext);
        if(empty.length > 0) {
            setTriedSave(keyOf(tabIndex));
            // ZK's FillMandatory, on the status line.
            model.showMessage(`${t("Fill mandatory fields:")} ${empty.map((field) => field.name).join(", ")}`);
            return false;
        }
        setTriedSave(undefined);
        return model.save(tabIndex, docAction);
    };

    const values = tabState.values;
    // The shown record, once saved.
    const savedId = !isNew ? tabState.saved?.id : undefined;
    // A tab's record's place of the total, "1/3".
    const placeIn = (tabIndex: number) => {
        const { page: shownPage, row } = view.records[tabIndex];
        return `${shownPage && row >= 0 ? shownPage.pageNo * shownPage.pageSize + row + 1 : 0}/${shownPage?.rowCount ?? 0}`;
    };
    // ZK's Record Info, of a saved record, as it stands: it doesn't save changes first. From the header it
    // isn't for a role whose Preference Level is None; only one whose level is Client sees the changes.
    const showRecordInfo = (tabIndex: number) => {
        runEnvRequest((authToken) => getPreferenceType(authToken, Number(contextText(loginContext[CTX.roleId]))))
            .then((level) => { if(level !== "N" || tabIndex !== current) setRecordInfo({ tabIndex, showChanges: level === "C" }); })
            .catch((error: unknown) => model.showMessage(String(error)));
    };
    // The names of the fields the record shows, by column.
    const shownFieldNames = (tabIndex: number) => {
        const states = tabFieldStates(view.state, tabIndex, loginContext);
        return new Map(definition.tabs[tabIndex].fields.filter((field) => field.displayed && (states[field.columnName]?.displayed ?? true))
            .map((field) => [field.columnName, field.name]));
    };
    const infoState = recordInfo && view.state.tabs[recordInfo.tabIndex];
    // ZK's Export, for a role that may export the tab's table; its message (AccessCannotExport) else.
    const exportRecords = () => leave(() => {
        runEnvRequest((authToken) => canExportTable(authToken, Number(contextText(loginContext[CTX.roleId])), tab.tableId))
            .then((allowed) => allowed ? setExportOpen(true) : model.showMessage(t("You cannot export this Information.")))
            .catch((error: unknown) => model.showMessage(String(error)));
    });
    // What ZK's Post-it and Chat titles name the record by: its key field's name, and its document
    // number or name.
    const noteHeader = `${tab.fields.find((field) => field.key)?.name ?? tab.name}: ${
        contextText(values.DocumentNo ?? null) || contextText(values.Name ?? null)}`;
    // What names the record in a lookup that points at it, as its identifier would.
    const recordName = (shown: Record<string, RecordValue>, id?: number) =>
        contextText(shown.DocumentNo ?? null) || contextText(shown.Name ?? null) || contextText(shown.Value ?? null) || String(id ?? "");
    const resolveRecord = windowResolver(view.state, current, loginContext);
    // A tab's DocAction chooses a document action; another button with a process opens it for the
    // tab's record, through the opener a process menu entry has. A record not saved yet has none to
    // run for.
    const tabButtonAction = (tabIndex: number, column: string) => {
        const state = view.state.tabs[tabIndex];
        if(state.isNew || !state.saved) return undefined;
        if(column === "DocAction") return () => setChoosingDocAction(tabIndex);
        const field = definition.tabs[tabIndex].fields.find((candidate) => candidate.columnName === column);
        if(!field?.processId || !processOpener) return undefined;
        const processId = field.processId;
        // As ZK's: it saves without the question for moving on.
        return () => leave(() => setShownProcess({ tabIndex, processId, name: field.name, description: field.description }), false);
    };
    const buttonAction = (column: string) => isNew ? undefined : tabButtonAction(current, column);
    // A lookup's label opens the record its value is, in a new tab, as ZK's: when the role may open
    // its window, even while it is empty.
    const zoomAction = (column: string) => {
        const field = tab.fields.find((candidate) => candidate.columnName === column);
        const value = values[column];
        if(!field || !zoomable.has(column)) return undefined;
        return () => {
            zoomTo(field, value, resolveRecord("IsSOTrx") === "Y")
                .then((opened) => {
                    if(!opened) model.showMessage(t("This {0} has no window to open it in.", field.name));
                })
                .catch((error: unknown) => model.showMessage(String(error)));
        };
    };
    // What a right click on a tab's field does: opens its menu, when it has one.
    const menuOf = (tabIndex: number) => (column: string) => {
        const field = definition.tabs[tabIndex].fields.find((candidate) => candidate.columnName === column);
        return field && fieldMenuEntries(field).length > 0 ? (at: IContextMenuPoint) => setFieldMenu({ tabIndex, field, at }) : undefined;
    };
    const printProcessId = tab.printProcessId;
    // A saved record's attachment, as ZK's toolbar Attachment.
    const attachments = tabState.saved && !isNew ? () => leave(() => setAttachmentsOpen(true)) : undefined;
    const print = printProcessId && !hidden.has("Print") && tabState.saved && !isNew && processOpener
        ? () => leave(() => setShownProcess({ tabIndex: current, processId: printProcessId, name: tab.name, autoStart: true, asPage: true })) : undefined;

    // A tab's buttons shown on the toolbar ("Y" only there, "B" in the form too), as their logic
    // shows them.
    const fieldStates = tabFieldStates(view.state, current, loginContext);
    const tabToolbarFields = (tabIndex: number, states: Record<string, FieldState>) => definition.tabs[tabIndex].fields
        .filter((field) => field.displayType === DISPLAY_TYPE.button && (field.toolbarButton === "Y" || field.toolbarButton === "B")
            && (states[field.columnName]?.displayed ?? true));
    // In the toolbar's Process menu, as ZK's; disabled on a new record or with no record shown.
    // Then the processes the tab adds (AD_ToolBarButton), as their logic shows them; SQL logic counts as none.
    const addedProcesses = (tabIndex: number): ProcessMenuItem[] => {
        const resolve = windowResolver(view.state, tabIndex, loginContext);
        const { saved, isNew: unsaved } = view.state.tabs[tabIndex];
        return toolbarButtons.processesOf(definition.tabs[tabIndex].id).filter((button) => logicHolds(button.displayLogic, resolve) ?? true)
            .map(({ key, processId, name, description, readOnlyLogic }) => ({ key, label: name, title: description,
                onClick: saved && !unsaved && processOpener && !(logicHolds(readOnlyLogic, resolve) ?? false)
                    ? () => leave(() => setShownProcess({ tabIndex, processId, name, description }), false) : undefined }));
    };
    const processItems = record && !isNew ? [...tabToolbarFields(current, fieldStates)
        .map((field) => ({ key: field.columnName, label: field.name, title: field.description,
            onClick: buttonAction(field.columnName) })), ...addedProcesses(current)] : [];

    // Moving off a record with changes saves it first, as ZK does with Auto Commit on (its
    // saveAndNavigate): the shown record or the detail's line. It stays when the save fails, its error
    // shown. A new record nothing was typed in is dropped: its defaults count as changes, so it is
    // what the user set that counts.
    const undoRecord = (tabIndex = current) => {
        setTriedSave(undefined);
        model.undo(tabIndex);
    };
    // Resolves once the action is done, false when it stayed.
    const leave = async (action: () => unknown, navigating = true): Promise<boolean> => {
        // A save's missing fields are for the record it was tried on: every new record is keyed
        // alike, so the next one mustn't inherit them.
        const go = async () => {
            setTriedSave(undefined);
            await action();
            return true;
        };
        if(sorter && !(await sorter())) return false;
        if(pending === undefined) return go();
        const pendingState = view.state.tabs[pending];
        if(pendingState.isNew ? pendingState.edited.length === 0 : !isDirty(pendingState)) {
            model.undo(pending);
            return go();
        }
        return await save(undefined, pending, navigating) ? go() : false;
    };

    // The detail pane's New, Save and Delete, as ZK's: enabled as its DetailPane enables them.
    const detailReadOnly = detailIndex === undefined || isTabReadOnly(view.state, detailIndex, loginContext);
    // A tab shown as a form (single row) is edited in the main area; another, in its grid.
    const editInGrid = detailTab !== undefined && !opensAsForm(detailTab) && !detailReadOnly;
    const canNewDetail = !hiddenDetail.has("New") && detailTab !== undefined && detailTab.insertRecord && !detailTab.sortTab && !detailReadOnly && !view.busy;
    const canSaveDetail = !hiddenDetail.has("Save") && (detailChanged || (sorter !== undefined && !tab.sortTab)) && !view.busy;
    // A sort tab's order: of the records under the record of the tab above it.
    const sortTabOf = (tabIndex: number, parentTab: number | undefined): SortTabProps => ({
        tab: definition.tabs[tabIndex],
        parentId: parentTab === undefined ? undefined : view.state.tabs[parentTab].saved?.id,
        onSaverChange: (saver) => setSorter(() => saver),
    });
    const detailTicked = tickedIds(detailIndex);
    const canDeleteDetail = !hiddenDetail.has("Delete") && detailState !== undefined && !detailTab?.sortTab && !detailChanged && !detailReadOnly && !view.busy
        && (detailState.saved !== null || detailTicked.length > 0);
    const newDetail = () => {
        if(detailIndex === undefined || !detailTab) return;
        const detail = detailIndex;
        if(editInGrid && !touch) leave(() => model.newRecord(detail, true));
        else leave(() => {
            model.openTab(detail, "form");
            model.newRecord(detail);
        });
    };
    const detailFieldStates = detailIndex !== undefined ? tabFieldStates(view.state, detailIndex, loginContext) : {};
    // A tab's current record, edited in a grid.
    const gridEditing = (tabIndex: number): RecordGridEditing => ({
        windowId: definition.id,
        values: view.state.tabs[tabIndex].values,
        fieldStates: tabIndex === current ? fieldStates : detailFieldStates,
        readOnly: tabIndex === current ? readOnly : detailReadOnly,
        isNew: view.state.tabs[tabIndex].isNew,
        onValueChange: (column, value) => model.editValue(tabIndex, column, value),
        onValuesChange: (column, values) => model.editValues(tabIndex, column, values),
        resolve: windowResolver(view.state, tabIndex, loginContext),
        missing: missingIn(tabIndex).map((field) => field.columnName),
        fieldMenu: menuOf(tabIndex),
    });
    const detailEditing = editInGrid && detailIndex !== undefined ? gridEditing(detailIndex) : undefined;

    // ZK's Quick Form, of the shown tab or the detail pane's: both work on the window's own records.
    const mainQuickForm = quickFormTab(tab, readOnly);
    const detailQuickForm = detailTab && quickFormTab(detailTab, detailReadOnly);
    const quickForm = quickFormIndex === current ? mainQuickForm : quickFormIndex === detailIndex ? detailQuickForm : undefined;
    const quickFormGrid = (shown: TabDefinition) => {
        const key = layoutKey(shown.id, true);
        return customizedQuickForm(shown, gridLayouts.layouts[key], gridLayouts.resized[key]);
    };
    // What Customize starts from: the tab's or Quick Form's columns as they show now.
    const customizeProps = (() => {
        if(!customizing) return undefined;
        const dictionary = definition.tabs[customizing.tabIndex];
        const quickTab = customizing.quickForm ? quickFormTab(dictionary, false) : undefined;
        const shown = gridFields(quickTab ? quickFormGrid(quickTab) : customized(dictionary));
        const key = layoutKey(dictionary.id, customizing.quickForm);
        return {
            fields: quickTab ? gridFields(quickTab) : choosableFields(dictionary),
            shown: shown.map((field) => field.id),
            widths: Object.fromEntries(shown.map((field, index) => [field.id, gridColumnWidth(field, index)])),
            layout: gridLayouts.layouts[key],
            quickForm: customizing.quickForm,
            onSave: (layout: GridLayout) => {
                setCustomizing(undefined);
                try {
                    saveGridLayout(key, layout);
                } catch(error) {
                    // The browser's storage is full or turned off.
                    model.showMessage(String(error));
                }
            },
            onClose: () => setCustomizing(undefined),
        };
    })();
    const openQuickForm = (tabIndex: number) => leave(() => setQuickFormIndex(tabIndex));
    const closeQuickForm = () => {
        setClosingQuickForm(false);
        setQuickFormIndex(undefined);
    };
    const quickFormProps = (tabIndex: number, shown: TabDefinition): QuickFormProps => {
        const state = view.state.tabs[tabIndex];
        const blank = state.isNew && state.edited.length === 0;
        const mayAdd = shown.insertRecord && !toolbarButtons.hiddenIn(shown.id).has("New");
        const ticked = tickedIds(tabIndex);
        const inTab = (action: () => unknown) => () => leave(action);
        return {
            tab: quickFormGrid(shown), records: view.records[tabIndex], editing: gridEditing(tabIndex), locale, message: view.message, busy: view.busy,
            canNew: mayAdd, canDelete: !state.isNew && !view.busy && (state.saved !== null || ticked.length > 0),
            onStep: async (by) => {
                // As ZK's: a new record nothing is typed in isn't followed by another; going up drops it.
                if(blank) {
                    if(by < 0 && view.records[tabIndex].row >= 0) model.undo(tabIndex);
                    return true;
                }
                return leave(async () => {
                    if(!await model.step(by, tabIndex) && by > 0 && mayAdd) await model.newRecord(tabIndex, true);
                });
            },
            onRowSelect: (row) => leave(() => model.selectRow(tabIndex, row)),
            onNew: inTab(() => model.newRecord(tabIndex, true)),
            // Nothing to save on a new record nothing is typed in.
            onSave: async () => blank || (!isDirty(state) && !state.isNew) || save(undefined, tabIndex),
            onIgnore: () => undoRecord(tabIndex),
            onDelete: () => askDelete(tabIndex, ticked),
            onRefresh: inTab(() => model.refresh(tabIndex)),
            onSortBy: (column) => leave(() => model.sortBy(tabIndex, column)),
            onUnSort: inTab(() => model.unSort(tabIndex)),
            onPageChange: (pageNo) => leave(() => model.goToPage(tabIndex, pageNo)),
            onCheckedRowsChange: onTicks(tabIndex),
            onCustomize: () => setCustomizing({ tabIndex, quickForm: true }),
            onColumnResize: onColumnResize(shown, true),
            onOk: inTab(closeQuickForm),
            onCancel: () => {
                if(!blank && (isDirty(state) || state.isNew)) setClosingQuickForm(true);
                else leave(closeQuickForm);
            },
        };
    };
    // The detail pane's Process menu: its tab's toolbar buttons, as ZK's; none for a sort tab.
    const detailProcessItems = detailIndex !== undefined && detailTab && !detailTab.sortTab
        ? [...tabToolbarFields(detailIndex, detailFieldStates).map((field) => ({ key: field.columnName, label: field.name,
            title: field.description, onClick: tabButtonAction(detailIndex, field.columnName) })), ...addedProcesses(detailIndex)]
        : [];
    // Toggled to a form, the pane shows its current record there, edited as in its grid.
    const canToggleDetail = detailTab !== undefined && !detailTab.sortTab;
    const detailFormProps = detailForm && canToggleDetail && detailIndex !== undefined && detailTab && detailState
        && (detailState.saved || detailState.isNew) ? {
        windowId: definition.id,
        tab: detailTab,
        values: detailState.values,
        fieldStates: detailFieldStates,
        readOnly: detailReadOnly,
        locale,
        onValueChange: (column: string, value: RecordValue) => model.editValue(detailIndex, column, value),
        resolve: windowResolver(view.state, detailIndex, loginContext),
        missing: detailMissing.map((field) => field.columnName),
        buttonAction: (column: string) => tabButtonAction(detailIndex, column),
        fieldMenu: menuOf(detailIndex),
    } : undefined;
    // Its record buttons, as ZK's detail pane shows them beside the form.
    const detailPage = detailIndex !== undefined ? view.records[detailIndex].page : null;
    const detailRow = detailIndex !== undefined ? view.records[detailIndex].row : -1;
    const detailNavigator = detailFormProps && detailIndex !== undefined && detailPage && !detailState?.isNew ? {
        status: placeIn(detailIndex),
        onStatusClick: () => showRecordInfo(detailIndex),
        canStepBack: detailPage.pageNo > 0 || detailRow > 0,
        canStepForward: detailPage.pageNo < detailPage.pageCount - 1 || detailRow < detailPage.records.length - 1,
        onStep: (by: 1 | -1) => leave(() => model.step(by, detailIndex)),
        onEnd: (end: "first" | "last") => leave(() => model.toEnd(end, detailIndex)),
    } : undefined;

    // The saved record a button's process runs for.
    const processRecord = shownProcess ? view.state.tabs[shownProcess.tabIndex].saved : undefined;
    // The record a document action is being chosen for, and its document type as ZK's dialog reads
    // it: C_DocType_ID, else the target type of a document not yet completed.
    const docAction = choosingDocAction !== undefined ? (() => {
        const tabIndex = choosingDocAction;
        const docValues = view.state.tabs[tabIndex].values;
        const idValue = (column: string) => Number(contextText(docValues[column]) || 0);
        return { tabIndex, values: docValues, tableName: definition.tabs[tabIndex].tableName,
            docTypeId: idValue("C_DocType_ID") || idValue("C_DocTypeTarget_ID"),
            resolve: windowResolver(view.state, tabIndex, loginContext) };
    })() : undefined;

    // On a small screen, whether the detail tabs show in the record's place. Kept by tab: a line opened
    // from them shows as a record, and going back up shows them again.
    const showingDetails = detailsOver === current && details.length > 0 && !isNew && record !== undefined;
    // With a finger a new record is typed in the form, not in a row of the grid.
    const newMain = () => leave(async () => {
        if(touch) model.setViewMode("form");
        await model.newRecord(current);
        // Its first fields, wherever the last record was scrolled to.
        main.current?.querySelector(".recordForm")?.scrollTo({ top: 0 });
    });

    // ZK's window keys (ADWindowToolbar's altKeyMap, BreadCrumb's Alt+Left/Right). `code`, not
    // `key`: on a Mac, Alt changes the letter typed.
    const onKeyDown = (event: KeyboardEvent) => {
        if(!event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
        switch(event.code) {
            case "KeyT": if(!hidden.has("Toggle")) toggleView(); break;
            case "KeyN": if(canNew) newMain(); break;
            case "KeyC": if(canCopy) copyRecord(); break;
            case "KeyS": if(canSave) save(); break;
            case "KeyZ": if(canUndo) undoRecord(); break;
            case "KeyD": if(canDelete) askDelete(current, mainTicked); break;
            case "KeyE": if(!hidden.has("Refresh")) refresh(); break;
            case "KeyF": if(!hidden.has("Find")) setFindChoice(!findOpen); break;
            case "KeyP": print?.(); break;
            case "ArrowUp": if(parent !== undefined && !hidden.has("ParentRecord")) leave(() => model.openTab(parent)); break;
            case "ArrowDown": if(view.detail !== undefined && !hidden.has("DetailRecord")) openDetail(); break;
            case "ArrowLeft": if(!atFirst) leave(() => model.step(-1)); break;
            case "ArrowRight": if(!atLast) leave(() => model.step(1)); break;
            case "Home": if(!atFirst) leave(() => model.toEnd("first")); break;
            case "End": if(!atLast) leave(() => model.toEnd("last")); break;
            default: return;
        }
        event.preventDefault();
    };

    // As ZK's toolbar query: picked, it finds at once, as Find's Advanced OK with it would (and Find
    // opens with its rows); none finds every record.
    const applyQuery: SavedQuerySelectorProps["onApply"] = (picked) => {
        if(!picked) {
            setQueryIds({ ...queryIds, [current]: undefined });
            leave(() => model.find(current, undefined));
            return;
        }
        const { fields, more } = findFields(tab);
        const advanced = advancedFilter([...fields, ...more], picked.rows, locale);
        if(advanced.error) {
            model.showMessage(advanced.error);
            return;
        }
        setQueryIds({ ...queryIds, [current]: picked.query.id });
        setFindRows({ ...findRows, [current]: picked.rows });
        leave(() => model.find(current, withHistory(advanced.filter, picked.history)));
    };

    return (
        <div className={"windowPage" + (showingDetails ? " details" : "")} onKeyDown={onKeyDown}>
            <div className="windowPage-top">
                <WindowToolbar findOpen={findOpen} hidden={hidden}
                               searchQuery={<SavedQuerySelector tab={tab} queryId={queryIds[current]} refreshKey={findOpen}
                                                                onApply={applyQuery} onError={(text) => model.showMessage(text)}
                                                                onNewQuery={() => setFindChoice(true)} />}
                               // ZK's setPressed("Find", isQueryActive() || (!isNewRow && m_onlyCurrentRows)):
                               // a transaction window starts with only current rows, so shows Find pressed on
                               // any saved record.
                               filtered={records.query.filter !== undefined || (!isNew && definition.windowType === "T")}
                               canGoUp={parent !== undefined}
                               canGoDown={view.detail !== undefined && record !== undefined}
                               onToggleView={toggleView} onToggleFind={() => setFindChoice(!findOpen)}
                               onRefresh={refresh}
                               onParent={() => parent !== undefined && leave(() => model.openTab(parent))}
                               onDetail={() => openDetail()}
                               canNew={canNew} canCopy={canCopy} onCopy={copyRecord} canSave={canSave} canUndo={canUndo} canDelete={canDelete}
                               onNew={newMain} onSave={() => sorter && tab.sortTab ? sorter() : save()}
                               onUndo={() => sorter && tab.sortTab ? setSortUndos(sortUndos + 1) : undoRecord()} onDelete={() => askDelete(current, mainTicked)}
                               onPrint={print} onAttachment={attachments} processItems={processItems}
                               moreActions={{
                                   Help: () => setHelpOpen(true),
                                   PostIt: savedId !== undefined ? () => setNoteOpen("postIt") : undefined,
                                   Chat: savedId !== undefined ? () => setNoteOpen("chat") : undefined,
                                   ActiveWorkflows: activeWorkflows(openEntry, tab.tableId, !isNew ? tabState.saved?.id : undefined,
                                       (text) => model.showMessage(text)),
                                   QuickForm: mainQuickForm && !view.busy ? () => openQuickForm(current) : undefined,
                                   // The grid's, as ZK's: not while the form shows.
                                   Customize: view.view === "grid" && !tab.sortTab ? () => setCustomizing({ tabIndex: current, quickForm: false }) : undefined,
                                   Export: savedId !== undefined && !tab.sortTab ? exportRecords : undefined,
                                   AttributeForm: features.attributes && savedId !== undefined ? () => leave(() => setRecordDialog("attributes")) : undefined,
                                   // As ZK's: where New is enabled, and the role has a template for the tab.
                                   CSVImport: canNew && importTemplates.length > 0 ? () => leave(() => setImportingTab(tab.id)) : undefined,
                                   // As ZK's: enabled while New or Save is.
                                   SaveCreate: canNew || canSave ? saveCreate : undefined,
                               }}
                               label={<LabelPopup tableId={tab.tableId}
                                   record={savedId !== undefined && tabState.saved?.uid ? { id: savedId, uu: tabState.saved.uid } : undefined}
                                   onError={(text) => model.showMessage(text)} />}
                               loadZoomAcross={zoomAcrossMenu(openEntry, tab.keyColumnName, !isNew ? tabState.saved?.id : undefined,
                                   resolveRecord("IsSOTrx") === "Y")}
                               moreMenus={{
                                   Lock: features.lock ? lockMenu(Number(contextText(loginContext[CTX.userId])), tab.tableId, savedId,
                                       <IIcon glyph={GLYPH.locked} />, (text) => model.showMessage(text), () => setRecordDialog("access")) : undefined,
                                   Archive: archiveMenu(tab.tableId, tab.tableName, savedId,
                                       (title, archives) => setArchivesShown({ title, archives })),
                                   Requests: requestsMenu(openEntry, tab, !isNew ? tabState.saved?.id : undefined,
                                       recordName(values, tabState.saved?.id), values),
                               }} />
                <TabBreadcrumb path={path} status={status} onStatusClick={savedId !== undefined ? () => showRecordInfo(current) : undefined}
                               onTabOpen={(index) => leave(() => model.openTab(index))}
                               canStepBack={!atFirst} canStepForward={!atLast}
                               onStep={(by) => leave(() => model.step(by))}
                               onEnd={(end) => leave(() => model.toEnd(end))} />
                {/* The Quick Form over the window shows its messages itself. */}
                <WindowStatusLine message={quickForm ? undefined : view.message?.text} error={view.message?.error} messageKey={view.message} />
            </div>
            <div ref={main} className="windowPage-main">
                {tab.sortTab ? <SortTab key={sortUndos} {...sortTabOf(current, parent)} />
                    : view.view === "grid" || (!record && !isNew)
                    ? <RecordGrid tab={gridTab} onColumnResize={onColumnResize(tab)} records={records} locale={locale}
                                  onRowSelect={(row) => leave(() => model.selectRow(current, row))}
                                  onRowOpen={(row) => {
                                      leave(() => {
                                          model.selectRow(current, row);
                                          model.setViewMode("form");
                                      });
                                  }}
                                  onSortBy={(column) => leave(() => model.sortBy(current, column))}
                                  onCheckedRowsChange={onTicks(current)}
                                  emptyText={waitingForFind ? t("Find the records to show, or Find with nothing filled in for all.")
                                      : parent === undefined
                                          ? t("No Records found. A tab with more records than a query may return shows them only once found: use Find.")
                                          : undefined} />
                    : <RecordForm windowId={definition.id} tab={tab} values={view.state.tabs[current].values}
                                  fieldStates={fieldStates}
                                  readOnly={readOnly} locale={locale}
                                  onValueChange={(column, value) => model.editValue(current, column, value)}
                                  onValuesChange={(column, values) => model.editValues(current, column, values)}
                                  resolve={resolveRecord} buttonAction={buttonAction} zoomAction={zoomAction} fieldMenu={menuOf(current)}
                                  missing={missing.map((field) => field.columnName)} />}
            </div>
            {page && page.pageCount > 1 &&
                <WindowStatusBar>
                    <IPaging pageNo={page.pageNo} pageCount={page.pageCount}
                             onPageChange={(pageNo) => leave(() => model.goToPage(current, pageNo))} />
                </WindowStatusBar>}
            {details.length > 0 && (record || isNew) &&
                // As ZK's: the detail pane resized, or collapsed, from a splitter along its top. Under
                // a new record it shows, empty, its buttons disabled, until the record is saved.
                <IResizableDiv direction={IResizableDiv.direction.south} className="windowPage-detail">
                    <DetailPane tabs={details.map((detail) => ({ ...detail, tab: customized(detail.tab) }))} selected={view.detail}
                                records={isNew ? NO_DETAIL_RECORDS : view.detail !== undefined ? view.records[view.detail] : undefined}
                                locale={locale} disabled={isNew} hidden={hiddenDetail}
                                // Under a new record, only which tab shows: it isn't left or saved for it.
                                onTabSelect={(index) => isNew ? model.showDetail(index) : leave(() => model.showDetail(index))}
                                onRowSelect={(row) => detailIndex !== undefined && leave(() => model.selectRow(detailIndex, row))}
                                editing={detailEditing}
                                canNew={canNewDetail} canSave={canSaveDetail} canDelete={canDeleteDetail}
                                onNew={newDetail}
                                onSave={() => sorter ? sorter() : detailIndex !== undefined && save(undefined, detailIndex)}
                                sort={detailIndex !== undefined && detailTab?.sortTab ? sortTabOf(detailIndex, current) : undefined}
                                onDelete={() => detailIndex !== undefined && askDelete(detailIndex, detailTicked)}
                                onCheckedRowsChange={detailIndex !== undefined ? onTicks(detailIndex) : undefined}
                                processItems={detailProcessItems}
                                form={detailFormProps} navigator={detailNavigator}
                                onQuickForm={detailIndex !== undefined && detailQuickForm ? () => openQuickForm(detailIndex) : undefined}
                                onCustomize={detailIndex !== undefined && detailTab && !detailTab.sortTab
                                    ? () => setCustomizing({ tabIndex: detailIndex, quickForm: false }) : undefined}
                                onColumnResize={detailTab && onColumnResize(detailTab)}
                                onToggle={canToggleDetail ? () => setDetailForm(!detailForm) : undefined}
                                onOpen={openDetail}
                                onPageChange={(pageNo) => view.detail !== undefined && model.goToPage(view.detail, pageNo)} />
                </IResizableDiv>}
            {details.length > 0 && (record || isNew) &&
                <RecordDetailSwitch recordLabel={tab.name} details={showingDetails} canShowDetails={!isNew}
                                    onDetailsChange={(shown) => setDetailsOver(shown ? current : undefined)} />}
            {findOpen &&
                <FindDialog key={current} tab={tab} values={findValues[current] ?? {}} rows={findRows[current]} locale={locale}
                            resolve={resolveRecord}
                            onFind={(filter, values, rows, queryId) => {
                                setFindValues({ ...findValues, [current]: values });
                                setFindRows({ ...findRows, [current]: rows });
                                setQueryIds({ ...queryIds, [current]: queryId });
                                setFindChoice(false);
                                leave(() => model.find(current, filter));
                            }}
                            // As ZK's New: closes Find and starts a new record.
                            onNew={canNew ? () => {
                                setFindChoice(false);
                                newMain();
                            } : undefined}
                            // As ZK's: cancelling the Find the window opened with, before any record
                            // was read, closes the window.
                            onCancel={() => {
                                if(waitingForFind && closeTab) closeTab();
                                else setFindChoice(false);
                            }} />}
            {docAction &&
                <DocActionDialog docTypeId={docAction.docTypeId} roleId={Number(contextText(loginContext[CTX.roleId]))}
                                 current={contextText(docAction.values.DocAction) || undefined}
                                 status={{
                                     tableName: docAction.tableName,
                                     docStatus: contextText(docAction.values.DocStatus),
                                     processing: docAction.values.Processing === true,
                                     orderType: docAction.resolve("OrderType"),
                                     isSOTrx: docAction.resolve("IsSOTrx") === "Y",
                                 }}
                                 onRun={(action) => {
                                     setChoosingDocAction(undefined);
                                     save(action, docAction.tabIndex, true);
                                 }}
                                 onCancel={() => setChoosingDocAction(undefined)} />}
            {shownProcess && !shownProcess.asPage && processRecord &&
                <ProcessDialog processId={shownProcess.processId} name={shownProcess.name}
                               isSOTrx={windowResolver(view.state, shownProcess.tabIndex, loginContext)("IsSOTrx") === "Y"}
                               record={{ id: processRecord.id, tableId: definition.tabs[shownProcess.tabIndex].tableId,
                                   context: recordContext(view.state, shownProcess.tabIndex), windowId: definition.id }}
                               onCancel={() => setShownProcess(undefined)}
                               onOpenAsPage={() => setShownProcess({ ...shownProcess, asPage: true })}
                               // As ZK's: the dialog closes, the record is read again and the status
                               // line shows what the run gave.
                               onDone={(result, error) => {
                                   setShownProcess(undefined);
                                   model.refresh(shownProcess.tabIndex);
                                   if(error) model.showMessage(error);
                                   else if(result) model.showMessage(result.summary
                                       || (result.isError ? t("The process failed") : t("The process finished")), result.isError);
                                   if(result && result.logs.length > 0) setProcessLog({ title: shownProcess.name, result });
                               }} />}
            {processLog && <ProcessLogDialog title={processLog.title} result={processLog.result} locale={locale} onClose={() => setProcessLog(undefined)} />}
            {shownProcess?.asPage && processOpener && processRecord &&
                <div className="windowPage-process">
                    {createElement(processOpener, {
                        entry: { id: 0, name: shownProcess.name, description: shownProcess.description,
                            action: MENU_ACTION.process, targetId: shownProcess.processId,
                            isSOTrx: windowResolver(view.state, shownProcess.tabIndex, loginContext)("IsSOTrx") === "Y", children: [] },
                        record: { id: processRecord.id, tableId: definition.tabs[shownProcess.tabIndex].tableId,
                            context: recordContext(view.state, shownProcess.tabIndex), windowId: definition.id },
                        autoStart: shownProcess.autoStart,
                        onClose: () => {
                            setShownProcess(undefined);
                            model.refresh(shownProcess.tabIndex);
                        },
                    })}
                </div>}
            {helpOpen && <HelpDialog window={definition} onClose={() => setHelpOpen(false)} />}
            {archivesShown && <ArchiveDialog title={archivesShown.title} tableName={tab.tableName}
                                             archives={archivesShown.archives} onClose={() => setArchivesShown(undefined)}
                                             onError={(text) => model.showMessage(text)} />}
            {quickForm && quickFormIndex !== undefined && <QuickForm {...quickFormProps(quickFormIndex, quickForm)} />}
            {closingQuickForm && quickForm && quickFormIndex !== undefined &&
                // As ZK's: yes saves, no drops the changes; it closes either way, unless the save is refused.
                <ConfirmDialog heading={quickForm.name} message={t("Do you want to save changes?")} icon={ConfirmDialog.questionIcon}
                               confirmLabel={t("Save")}
                               onConfirm={() => {
                                   setClosingQuickForm(false);
                                   leave(closeQuickForm, false);
                               }}
                               onCancel={() => {
                                   undoRecord(quickFormIndex);
                                   closeQuickForm();
                               }} />}
            {askingToSave &&
                <ConfirmDialog heading={definition.name} message={askingToSave.lines.map((line, index) => <div key={index}>{line}</div>)}
                               icon={ConfirmDialog.questionIcon} confirmLabel={t("Save")}
                               onConfirm={() => {
                                   setAskingToSave(undefined);
                                   askingToSave.answer(true);
                               }}
                               onCancel={() => {
                                   setAskingToSave(undefined);
                                   askingToSave.answer(false);
                               }} />}
            {customizeProps && <CustomizeDialog {...customizeProps} />}
            {exportOpen && tabState.saved && !isNew &&
                <ExportDialog source={{ windowSlug: definition.slug, tab: gridTab, query: records.query, current: tabState.saved,
                                  parent: parent !== undefined && view.state.tabs[parent].saved
                                      ? { tabSlug: definition.tabs[parent].slug, recordId: view.state.tabs[parent].saved.id } : undefined }}
                              details={details.map((detail) => customized(detail.tab))} selectedDetailId={detailTab?.id} locale={locale}
                              onClose={() => setExportOpen(false)} />}
            {importingTab === tab.id && importTemplates.length > 0 &&
                <ImportDialog tabName={tab.name} templates={importTemplates} onImported={() => model.refresh(current)}
                              onClose={() => setImportingTab(undefined)} />}
            {fieldMenu && (() => {
                const { tabIndex, field, at } = fieldMenu;
                const { saved, values: shownValues } = view.state.tabs[tabIndex];
                return <WindowFieldMenu at={at} windowId={definition.id} tab={definition.tabs[tabIndex]} field={field} value={shownValues[field.columnName] ?? null}
                                        editable={tabFieldStates(view.state, tabIndex, loginContext)[field.columnName]?.editable ?? false}
                                        record={saved ? { id: saved.id, uid: saved.uid } : undefined}
                                        resolve={windowResolver(view.state, tabIndex, loginContext)} locale={locale}
                                        onValueChange={(value) => model.editValue(tabIndex, field.columnName, value)}
                                        onRename={(value) => model.renameValue(tabIndex, field.columnName, value)}
                                        onMessage={(text, error) => model.showMessage(text, error)}
                                        onClose={() => setFieldMenu(undefined)} />;
            })()}
            {recordInfo && infoState?.saved && !infoState.isNew &&
                <RecordInfoDialog subject={{ tab: definition.tabs[recordInfo.tabIndex], recordId: infoState.saved.id, uid: infoState.saved.uid,
                                      values: infoState.saved.values }}
                                  status={recordInfo.tabIndex === current && status ? status : placeIn(recordInfo.tabIndex)}
                                  showChanges={recordInfo.showChanges} userId={Number(contextText(loginContext[CTX.userId]))}
                                  isSOTrx={windowResolver(view.state, recordInfo.tabIndex, loginContext)("IsSOTrx") !== "N"}
                                  names={{
                                      windowName: definition.name,
                                      recordName: recordInfo.tabIndex === 0 ? definition.name : definition.tabs[recordInfo.tabIndex].name,
                                      fields: shownFieldNames(recordInfo.tabIndex),
                                  }}
                                  locale={locale} onClose={() => setRecordInfo(undefined)} />}
            {recordDialog === "attributes" && savedId !== undefined &&
                <RecordAttributesDialog tableId={tab.tableId} recordId={savedId} locale={locale} resolve={resolveRecord}
                                        onClose={() => setRecordDialog(undefined)} />}
            {recordDialog === "access" && savedId !== undefined &&
                <RecordAccessDialog clientId={Number(contextText(loginContext[CTX.clientId]))} tableId={tab.tableId} recordId={savedId}
                                    onClose={() => setRecordDialog(undefined)} />}
            {noteOpen === "postIt" && savedId !== undefined &&
                <PostItDialog tableId={tab.tableId} recordId={savedId} header={noteHeader}
                              onClose={() => setNoteOpen(undefined)} onError={(text) => model.showMessage(text)} />}
            {noteOpen === "chat" && savedId !== undefined &&
                <ChatDialog tableId={tab.tableId} recordId={savedId} header={noteHeader}
                            onClose={() => setNoteOpen(undefined)} onError={(text) => model.showMessage(text)} />}
            {attachmentsOpen && tabState.saved &&
                <AttachmentDialog tableName={tab.tableName} recordId={tabState.saved.id} recordName={tab.name}
                                  onClose={() => setAttachmentsOpen(false)} />}
            {confirmingDelete !== undefined &&
                // As ZK's: ticked rows are deleted as the grid's selection, else the current record.
                // A detail line on its own counts as one selected.
                <ConfirmDialog heading={confirmingDelete.ids || confirmingDelete.tabIndex !== current
                                   ? t("{0} - {1} Selected", definition.name, confirmingDelete.ids?.length ?? 1)
                                   : definition.tabs[current].name}
                               message={confirmingDelete.ids || confirmingDelete.tabIndex !== current
                                   ? t("Delete Selected Items") : t("Delete Record?")}
                               icon={ConfirmDialog.questionIcon}
                               confirmLabel={t("Delete")}
                               onConfirm={() => {
                                   setConfirmingDelete(undefined);
                                   model.deleteRecord(confirmingDelete.tabIndex, confirmingDelete.ids);
                               }}
                               onCancel={() => setConfirmingDelete(undefined)} />}
        </div>
    )
}

const WindowPage = (props: WindowPageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultWindowPage}
        props={props}
    />
}

WindowPage.key = KEY;
WindowPage.Default = DefaultWindowPage;

export default WindowPage;

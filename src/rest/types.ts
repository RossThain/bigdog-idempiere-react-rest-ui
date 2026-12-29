import type {GeneralSearch} from "./generalInfo";
export interface NamedId {
    id: number;
    name: string;
}

export interface LoginParameters {
    clientId: number;
    roleId: number;
    organizationId?: number;
    warehouseId?: number;
    language?: string;
}

export interface LoggedIn {
    authToken: string;
    clients: NamedId[];
}

export interface SessionTokens extends LoginParameters {
    authToken: string;
    refreshToken: string;
    userId: number;
    language: string;
    menuTreeId: number;
}

export interface Lookup {
    id: number | string;
    identifier: string;
    // A field with several choices: each of them. `id` is then theirs, comma-separated.
    selections?: Lookup[];
    // An image's content, as base64. It is sent with the id: the server drops an image sent without it.
    data?: string;
}

export type RecordValue = string | number | boolean | null | Lookup;

export interface ModelRecord {
    id: number;
    uid?: string;
    values: Record<string, RecordValue>;
}

export interface ModelPage {
    rowCount: number;
    records: ModelRecord[];
}

// What a menu entry opens: AD_Menu.Action. A folder has none.
export const MENU_ACTION = {
    window: "W",
    form: "X",
    process: "P",
    report: "R",
    workflow: "F",
    task: "T",
    workbench: "B",
    info: "I",
    detail: "D",
} as const;

export interface MenuNode {
    id: number;
    name: string;
    description?: string;
    action?: string;
    targetId?: number;
    isSOTrx: boolean;
    children: MenuNode[];
}

// An AD_Form: what a form menu entry opens.
// A dashboard gadget (PA_DashboardContent).
export interface DashboardContent {
    id: number;
    name: string;
    description?: string;
    help?: string;
    // Which gadget it is, as ZK finds its screen: e.g. "/zul/favourites.zul". Gadgets without one
    // are a window, process, goal, chart or HTML.
    zulFilePath?: string;
    collapsible: boolean;
}

// A gadget where a user's dashboard shows it (PA_DashboardPreference, else the content's defaults).
export interface DashboardGadget {
    content: DashboardContent;
    // On the home page, else in the side panel.
    showInDashboard: boolean;
    columnNo: number;
    line: number;
    collapsedByDefault: boolean;
    // Its share of a row's width.
    flexGrow: number;
}

export interface FormDefinition {
    id: number;
    name: string;
    description?: string;
    help?: string;
    // Which form it is, as ZK finds its screen: e.g. "org.compiere.apps.form.VTrxMaterial".
    className?: string;
}

export interface MenuTree {
    name: string;
    description?: string;
    entries: MenuNode[];
}

// A window's dictionary: what `GridWindowVO`, `GridTabVO` and `GridFieldVO` hold in iDempiere.
// Logic is "" when there is none, as there.
export interface WindowDefinition {
    id: number;
    // The windows endpoints address a window and its tabs by slug.
    slug: string;
    name: string;
    description?: string;
    help?: string;
    // AD_Window.WindowType: "M" maintain, "T" transaction, "Q" query.
    windowType?: string;
    // AD_Window.TitleLogic: what the window's tab title shows after its name, such as "@Name@".
    titleLogic?: string;
    // In SeqNo order.
    tabs: TabDefinition[];
}

export interface TabDefinition {
    id: number;
    slug: string;
    name: string;
    description?: string;
    help?: string;
    seqNo: number;
    tabLevel: number;
    tableId: number;
    tableName: string;
    // AD_Table.IsHighVolume: the window asks what to find before reading the tab, as ZK does.
    highVolume: boolean;
    readOnly: boolean;
    readOnlyLogic: string;
    displayLogic: string;
    singleRow: boolean;
    // The grid's columns are the user's own (Customize), and those with no value are hidden.
    customized?: boolean;
    hideEmptyColumns?: boolean;
    insertRecord: boolean;
    whereClause: string;
    orderByClause: string;
    translationTab: boolean;
    sortTab: boolean;
    // A sort tab's columns: the order (AD_ColumnSortOrder_ID), and whether it is in it (AD_ColumnSortYesNo_ID).
    sortColumnId?: number;
    sortShownColumnId?: number;
    advancedTab: boolean;
    infoTab: boolean;
    // AD_Tab.AD_Process_ID: what the toolbar's Print runs for the tab's record.
    printProcessId?: number;
    // AD_Tab.CommitWarning: shown, asking whether to save, each time a record is saved.
    commitWarning?: string;
    // The tab's key column, when one of its fields is the key.
    keyColumnName?: string;
    // The column that links a detail tab to its parent: AD_Tab.AD_Column_ID, else one of the
    // tab's parent columns.
    linkColumnName?: string;
    // AD_Tab.Parent_Column_ID: the parent's column the link points to, when not the parent's key.
    parentColumnName?: string;
    // In SeqNo order.
    fields: FieldDefinition[];
}

// A field merged with its column, as the AD_Field_v view does: the field's value where it has one,
// else the column's.
// One line of a dictionary style (AD_StyleLine), as MStyle reads it.
export interface StyleLine {
    inlineStyle: string;
    displayLogic: string;
    theme: string;
}

export interface FieldDefinition {
    id: number;
    columnId: number;
    columnName: string;
    name: string;
    description?: string;
    help?: string;
    // AD_Reference_ID: how the value is shown and edited.
    displayType: number;
    referenceValueId?: number;
    validationRuleId?: number;
    seqNo: number;
    seqNoGrid: number;
    displayed: boolean;
    displayedGrid: boolean;
    sameLine: boolean;
    xPosition: number;
    columnSpan: number;
    numLines: number;
    fieldGroup?: string;
    // AD_FieldGroup.FieldGroupType: "C" collapsible, "L" label, "T" tab, "D" do nothing.
    fieldGroupType?: string;
    collapsedByDefault: boolean;
    includedTabId?: number;
    advanced: boolean;
    readOnly: boolean;
    updateable: boolean;
    alwaysUpdateable: boolean;
    mandatory: boolean;
    key: boolean;
    parent: boolean;
    identifier: boolean;
    encrypted: boolean;
    // A virtual column (ColumnSQL) is read-only and never mandatory.
    virtual: boolean;
    displayLogic: string;
    readOnlyLogic: string;
    mandatoryLogic: string;
    alwaysUpdatableLogic: string;
    defaultValue: string;
    callout: string;
    fieldLength: number;
    // AD_Field.DisplayLength: how many characters the field is meant to show, which sizes a text
    // column in the grid.
    displayLength?: number;
    processId?: number;
    placeholder?: string;
    // A label only, with no value.
    heading: boolean;
    // The value only, with no label.
    fieldOnly: boolean;
    // Where a button shows: "N" in the form, "Y" on the toolbar only, "B" both.
    toolbarButton: string;
    // Offered in the simple find (AD_Column.IsSelectionColumn).
    selectionColumn: boolean;
    // Shown in the window's quick entry (IsQuickEntry).
    quickEntry?: boolean;
    // AD_Column.SeqNoSelection: the order of the simple find's fields; 0 puts a field last.
    seqNoSelection: number;
    // The grid column's width in px, when the user set one (Customize).
    gridWidth?: number;
    // AD_Field.IsQuickForm: shown in the Quick Form.
    quickForm?: boolean;
    // AD_Column.IsAllowCopy, or the field's: Copy Record copies its value. Missing counts as yes.
    allowCopy?: boolean;
    // AD_FieldStyle_ID's and AD_LabelStyle_ID's lines, if any.
    fieldStyle?: StyleLine[];
    labelStyle?: StyleLine[];
}

// AD_Reference_ID of the built-in display types (`DisplayType` in iDempiere): what a field's
// `displayType` holds.
export const DISPLAY_TYPE = {
    string: 10,
    integer: 11,
    amount: 12,
    id: 13,
    text: 14,
    date: 15,
    dateTime: 16,
    list: 17,
    table: 18,
    tableDir: 19,
    yesNo: 20,
    location: 21,
    number: 22,
    binary: 23,
    time: 24,
    account: 25,
    rowId: 26,
    color: 27,
    button: 28,
    quantity: 29,
    search: 30,
    locator: 31,
    image: 32,
    assignment: 33,
    memo: 34,
    productAttribute: 35,
    textLong: 36,
    costPrice: 37,
    filePath: 38,
    fileName: 39,
    url: 40,
    printerName: 42,
    payment: 200012,
    chart: 53370,
    dashboardContent: 200122,
    singleSelectionGrid: 200127,
    multipleSelectionGrid: 200128,
    timestampWithTimeZone: 200133,
    timeZoneId: 200135,
    radioGroupList: 200152,
    chosenMultipleSelectionList: 200161,
    chosenMultipleSelectionTable: 200162,
    chosenMultipleSelectionSearch: 200163,
    schedulerState: 200173,
    recordId: 200202,
    uuid: 200231,
    tableUU: 200233,
    tableDirUU: 200234,
    searchUU: 200235,
    recordUU: 200240,
    json: 200267,
    imageUrl: 200271,
} as const;

// An info window (AD_InfoWindow) and its columns, as `GET /infos/{slug}/columns` gives them.
export interface InfoDefinition {
    id: number;
    // The infos endpoints address an info window by slug.
    slug: string;
    name: string;
    description?: string;
    help?: string;
    // AD_InfoWindow.AD_Table_ID: what a result is a record of, for zoom.
    tableId: number;
    // Windows its records open in, over the table's: AD_Window_ID, and PO_Window_ID for purchases.
    windowId?: number;
    purchaseWindowId?: number;
    // What to search by (IsQueryCriteria), in SeqNoSelection order then SeqNo.
    criteria: InfoColumn[];
    // What the results show (IsDisplayed), in SeqNo order.
    columns: InfoColumn[];
    // Its own order, as `$orderby` terms.
    orderBy: string[];
    // Given for ZK's general search, of a table with no info window: how its records are read, and the
    // columns they can't be sorted by.
    general?: GeneralSearch & { unsortable: string[] };
}

// An info column as a field, so the window kit's editors and grid cells serve it. `id` is its
// AD_InfoColumn_ID.
export interface InfoColumn extends FieldDefinition {
    // AD_InfoColumn.QueryOperator: how the server compares a criterion ("Like", "=", ">="...).
    queryOperator: string;
}

// A process and its parameters (AD_Process, AD_Process_Para), as `GET /processes/{slug}` gives them.
export interface ProcessDefinition {
    id: number;
    // The processes endpoints address a process by slug.
    slug: string;
    name: string;
    description?: string;
    help?: string;
    // AD_Process.IsReport: running it gives a report.
    isReport: boolean;
    // AD_Process.ShowHelp: "Y" asks first; "N" starts at once when there is nothing to ask; "S"
    // starts at once with the defaults when they fill every mandatory parameter.
    showHelp: string;
    // AD_Process.AD_Form_ID: the process opens this form instead of running.
    formId?: number;
    // The role may read AD_Process, so what follows is known.
    readable?: boolean;
    // AD_Process.ExecutionType: "B" always runs in the background, "F" never; empty for either.
    executionType?: string;
    // AD_Process.AllowMultipleExecution: it may run while another run of it does.
    concurrent?: boolean;
    // The report is a JasperReport, with no print format to choose.
    jasper?: boolean;
    reportViewId?: number;
    printFormatId?: number;
    // In SeqNo order.
    parameters: ProcessParameter[];
}

// A parameter as a field, as `GridFieldVO.createParameter` makes one, so the window kit's editors
// and logic serve it. `columnName` is the parameter's column name, `id` its AD_Process_Para_ID.
export interface ProcessParameter extends FieldDefinition {
    // Asks for a from and a to value.
    range: boolean;
    // The to value's default (DefaultValue2).
    defaultValueTo: string;
}

// One line of a process's log (AD_PInstance_Log).
export interface ProcessLog {
    date?: string;
    number?: number;
    message?: string;
}

// A file a process made: a report's PDF, or an export.
export interface ProcessFile {
    name: string;
    // Base64, or the text itself for a JSON export.
    content: string;
    base64: boolean;
}

// What running a process gave, as `ProcessInfo` holds it.
export interface ProcessResult {
    instanceId: number;
    summary: string;
    isError: boolean;
    logs: ProcessLog[];
    report?: ProcessFile;
    export?: ProcessFile;
}

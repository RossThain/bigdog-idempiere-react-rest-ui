import slugify from "./slugify";
import {HttpClient, iRestConfig} from "idempiere-rest-client";
import type {FieldDefinition, ModelRecord, RecordValue, TabDefinition, WindowDefinition, StyleLine} from "./types";
import {queryAllModels} from "./models";
import {type RawObject, toLookup, toRecordValue} from "./raw";

// A window's dictionary comes from three calls. `/windows/{slug}/tabs/{tab}/fields` gives only a
// few AD_Field columns: no column name, logic or display type. So:
//  1. `GET /windows?$filter=AD_Window_ID eq …&$expand=AD_Tab`: the window and its tabs, with the
//     slugs the other windows endpoints need
//  2. `GET /models/ad_field`: every field of those tabs
//  3. `GET /models/ad_column`: their columns
//  4. `GET /models/ad_fieldgroup`: their field groups, for the group's type
//  5. `GET /models/ad_table`: the tabs' tables, for their name and whether they are high volume
// and the fields are merged with their columns here, as the AD_Field_v view does. Field
// customisation per role or user (AD_UserDef_Field) and translations are not applied.

export const TAB_COLUMNS = [
    "Name", "Description", "Help", "SeqNo", "TabLevel", "AD_Table_ID", "AD_Column_ID", "Parent_Column_ID",
    "IsReadOnly", "ReadOnlyLogic", "DisplayLogic", "IsSingleRow", "IsInsertRecord", "WhereClause",
    "OrderByClause", "IsTranslationTab", "IsSortTab", "IsAdvancedTab", "IsInfoTab", "AD_Process_ID",
    "IsActive", "CommitWarning", "AD_ColumnSortOrder_ID", "AD_ColumnSortYesNo_ID",
];

export const FIELD_COLUMNS = [
    "Name", "Description", "Help", "AD_Tab_ID", "AD_Column_ID", "IsDisplayed", "DisplayLogic", "SeqNo",
    "IsSameLine", "IsReadOnly", "IsEncrypted", "DefaultValue", "IsMandatory", "AD_Reference_ID",
    "AD_Reference_Value_ID", "AD_Val_Rule_ID", "IsAlwaysUpdateable", "ReadOnlyLogic", "MandatoryLogic",
    "IsUpdateable", "AD_FieldGroup_ID", "Included_Tab_ID", "IsDisplayedGrid", "SeqNoGrid", "XPosition",
    "ColumnSpan", "NumLines", "IsAdvancedField", "Placeholder", "AlwaysUpdatableLogic", "IsHeading",
    "IsFieldOnly", "IsToolbarButton", "DisplayLength", "AD_FieldStyle_ID", "AD_LabelStyle_ID", "IsAllowCopy",
    "IsQuickForm", "IsQuickEntry",
];

export const COLUMN_COLUMNS = [
    "ColumnName", "FieldLength", "DefaultValue", "IsKey", "IsParent", "IsMandatory", "IsIdentifier",
    "IsEncrypted", "AD_Reference_ID", "AD_Reference_Value_ID", "AD_Val_Rule_ID", "Callout", "AD_Process_ID",
    "IsAlwaysUpdateable", "ReadOnlyLogic", "MandatoryLogic", "IsUpdateable", "ColumnSQL", "Placeholder",
    "AlwaysUpdatableLogic", "IsSelectionColumn", "SeqNoSelection", "IsToolbarButton", "IsAllowCopy",
];

export const FIELD_GROUP_COLUMNS = ["Name", "FieldGroupType", "IsCollapsedByDefault"];

export const TABLE_COLUMNS = ["TableName", "IsHighVolume"];

export const STYLE_LINE_COLUMNS = ["AD_Style_ID", "Line", "InlineStyle", "DisplayLogic", "Theme"];

export interface RawWindows {
    windows?: RawObject[];
}

export const getWindowDefinition = async (authToken: string, windowId: number): Promise<WindowDefinition> => {
    const select = ["Name", "Description", "Help", "WindowType", "TitleLogic", ...TAB_COLUMNS.map((column) => "AD_Tab/" + column)];
    const query = new URLSearchParams({
        "$filter": `AD_Window_ID eq ${windowId}`,
        "$expand": "AD_Tab",
        "$select": select.join(","),
    });
    const { data } = await HttpClient.get<RawWindows>(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/windows?${query}`, {
        headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
    });
    const window = data.windows?.[0];
    if(!window) throw new Error(`No window ${windowId}, or no access to it`);

    // The windows endpoint gives inactive tabs too; ZK leaves them out.
    const tabs = (Array.isArray(window.tabs) ? window.tabs as RawObject[] : []).filter((tab) => tab.IsActive !== false);
    window.tabs = tabs;
    const fields = tabs.length === 0 ? [] : await queryAllModels(authToken, "ad_field", {
        select: FIELD_COLUMNS,
        filter: [`AD_Tab_ID in (${tabs.map((tab) => tab.id).join(",")})`, "IsActive eq true"],
        orderBy: ["AD_Tab_ID", "SeqNo", "AD_Field_ID"],
    });
    const columnIds = new Set<number>();
    for(const field of fields) addId(columnIds, field.values.AD_Column_ID);
    for(const tab of tabs) {
        addId(columnIds, toRecordValue(tab.AD_Column_ID));
        addId(columnIds, toRecordValue(tab.Parent_Column_ID));
    }
    const columns = columnIds.size === 0 ? [] : await queryAllModels(authToken, "ad_column", {
        select: COLUMN_COLUMNS,
        filter: [`AD_Column_ID in (${[...columnIds].join(",")})`, "IsActive eq true"],
        orderBy: ["AD_Column_ID"],
    });
    const groupIds = new Set<number>();
    for(const field of fields) addId(groupIds, field.values.AD_FieldGroup_ID);
    const fieldGroups = groupIds.size === 0 ? [] : await queryAllModels(authToken, "ad_fieldgroup", {
        select: FIELD_GROUP_COLUMNS,
        filter: [`AD_FieldGroup_ID in (${[...groupIds].join(",")})`],
        orderBy: ["AD_FieldGroup_ID"],
    });
    const tableIds = new Set<number>();
    for(const tab of tabs) addId(tableIds, toRecordValue(tab.AD_Table_ID));
    const tables = tableIds.size === 0 ? [] : await queryAllModels(authToken, "ad_table", {
        select: TABLE_COLUMNS,
        filter: [`AD_Table_ID in (${[...tableIds].join(",")})`],
        orderBy: ["AD_Table_ID"],
    });
    const styleIds = new Set<number>();
    for(const field of fields) {
        addId(styleIds, field.values.AD_FieldStyle_ID);
        addId(styleIds, field.values.AD_LabelStyle_ID);
    }
    // MStyle.getStyleLines: active lines with a style, in line order.
    const styleLines = styleIds.size === 0 ? [] : await queryAllModels(authToken, "ad_styleline", {
        select: STYLE_LINE_COLUMNS,
        filter: [`AD_Style_ID in (${[...styleIds].join(",")})`, "IsActive eq true", "InlineStyle neq null"],
        orderBy: ["AD_Style_ID", "Line"],
    });
    return toWindowDefinition(window, fields, columns, fieldGroups, tables, styleLines);
}

// Plain conversion, so it can be tested on saved responses.
export const toWindowDefinition = (window: RawObject, fields: ModelRecord[], columns: ModelRecord[],
                                   fieldGroups: ModelRecord[] = [], tables: ModelRecord[] = [],
                                   styleLines: ModelRecord[] = []): WindowDefinition => {
    const stylesById = new Map<number, StyleLine[]>();
    for(const line of styleLines) {
        const styleId = idOf(line.values.AD_Style_ID);
        if(styleId === undefined) continue;
        const lines = stylesById.get(styleId) ?? [];
        lines.push({
            inlineStyle: text(line.values.InlineStyle).trim(),
            displayLogic: text(line.values.DisplayLogic),
            theme: text(line.values.Theme),
        });
        stylesById.set(styleId, lines);
    }
    const tablesById = new Map(tables.map((table) => [table.id, table.values]));
    const columnsById = new Map(columns.map((column) => [column.id, column.values]));
    const groupsById = new Map(fieldGroups.map((group) => [group.id, group.values]));
    const fieldsByTab = new Map<number, FieldDefinition[]>();
    for(const field of fields) {
        const column = columnsById.get(idOf(field.values.AD_Column_ID) ?? 0);
        const tabId = idOf(field.values.AD_Tab_ID);
        // A field on an inactive column isn't shown, as in AD_Field_v.
        if(!column || tabId === undefined) continue;
        const list = fieldsByTab.get(tabId) ?? [];
        list.push({
            ...toFieldDefinition(field, column, groupsById.get(idOf(field.values.AD_FieldGroup_ID) ?? 0)),
            fieldStyle: stylesById.get(idOf(field.values.AD_FieldStyle_ID) ?? 0),
            labelStyle: stylesById.get(idOf(field.values.AD_LabelStyle_ID) ?? 0),
        });
        fieldsByTab.set(tabId, list);
    }
    const values = toValues(window);
    const rawTabs = Array.isArray(window.tabs) ? window.tabs as RawObject[] : [];
    return {
        id: window.id as number,
        slug: String(window.slug ?? ""),
        name: text(values.Name),
        description: optionalText(values.Description),
        help: optionalText(values.Help),
        windowType: optionalText(lookupKey(values.WindowType)),
        titleLogic: optionalText(values.TitleLogic),
        tabs: withLinkColumns(rawTabs
            .map((tab) => toTabDefinition(tab, fieldsByTab.get(tab.id as number) ?? [], columnsById, tablesById))
            .sort((a, b) => a.seqNo - b.seqNo)),
    };
}

// A tab with no link column set takes one from its parent columns (IsParent), as
// `GridWindow.initTab` does: the only one, or the one that is the key of the parent tab. The first
// tab gets one too when its table has a single parent column.
const withLinkColumns = (tabs: TabDefinition[]): TabDefinition[] => tabs.map((tab, index) => {
    if(tab.linkColumnName) return tab;
    const parents = parentColumns(tab);
    if(parents.length <= 1) return { ...tab, linkColumnName: parents[0] };
    // iDempiere takes the first tab one level up, not the nearest.
    const parentTab = tabs.slice(0, index).find((other) => other.tabLevel + 1 === tab.tabLevel);
    if(!parentTab) return tab;
    const key = parentTab.keyColumnName ?? "";
    let linkColumnName: string | undefined;
    for(const parent of parents) {
        if(parent === key) {
            linkColumnName = parent;
            break;
        }
        // A parent tab with no single key: one of its own parent columns.
        if(key === "" && parentColumns(parentTab).includes(parent)) linkColumnName = parent;
    }
    return { ...tab, linkColumnName };
});

const parentColumns = (tab: TabDefinition) =>
    tab.fields.filter((field) => field.parent).map((field) => field.columnName);

type Values = Record<string, RecordValue>;

const toTabDefinition = (tab: RawObject, fields: FieldDefinition[], columnsById: Map<number, Values>,
                         tablesById: Map<number, Values>): TabDefinition => {
    const values = toValues(tab);
    const table = tablesById.get(idOf(values.AD_Table_ID) ?? 0);
    const columnName = (value: RecordValue) => optionalText(columnsById.get(idOf(value) ?? 0)?.ColumnName);
    fields.sort((a, b) => a.seqNo - b.seqNo);
    return {
        id: tab.id as number,
        slug: slugify(text(values.Name)),
        name: text(values.Name),
        description: optionalText(values.Description),
        help: optionalText(values.Help),
        seqNo: number(values.SeqNo),
        tabLevel: number(values.TabLevel),
        tableId: idOf(values.AD_Table_ID) ?? 0,
        tableName: text(table?.TableName),
        highVolume: yes(table?.IsHighVolume),
        readOnly: yes(values.IsReadOnly),
        readOnlyLogic: text(values.ReadOnlyLogic),
        displayLogic: text(values.DisplayLogic),
        singleRow: yes(values.IsSingleRow),
        insertRecord: !no(values.IsInsertRecord),
        whereClause: text(values.WhereClause),
        orderByClause: text(values.OrderByClause),
        translationTab: yes(values.IsTranslationTab),
        sortTab: yes(values.IsSortTab),
        sortColumnId: idOf(values.AD_ColumnSortOrder_ID),
        sortShownColumnId: idOf(values.AD_ColumnSortYesNo_ID),
        advancedTab: yes(values.IsAdvancedTab),
        infoTab: yes(values.IsInfoTab),
        printProcessId: idOf(values.AD_Process_ID),
        commitWarning: optionalText(values.CommitWarning),
        keyColumnName: fields.find((field) => field.key)?.columnName,
        linkColumnName: columnName(values.AD_Column_ID),
        parentColumnName: columnName(values.Parent_Column_ID),
        fields,
    };
}

const toFieldDefinition = (record: ModelRecord, column: Values, group: Values | undefined): FieldDefinition => {
    const field = record.values;
    // The field's value where it has one, else the column's (AD_Field_v's COALESCE).
    const merged = (name: string): RecordValue => field[name] ?? column[name] ?? null;
    return {
        id: record.id,
        columnId: idOf(field.AD_Column_ID) ?? 0,
        columnName: text(column.ColumnName),
        name: text(field.Name),
        description: optionalText(field.Description),
        help: optionalText(field.Help),
        displayType: idOf(merged("AD_Reference_ID")) ?? 0,
        referenceValueId: idOf(merged("AD_Reference_Value_ID")),
        validationRuleId: idOf(merged("AD_Val_Rule_ID")),
        seqNo: number(field.SeqNo),
        seqNoGrid: number(field.SeqNoGrid),
        displayed: yes(field.IsDisplayed),
        displayedGrid: yes(field.IsDisplayedGrid),
        sameLine: yes(field.IsSameLine),
        xPosition: number(field.XPosition),
        columnSpan: number(field.ColumnSpan),
        numLines: number(field.NumLines),
        fieldGroup: optionalText(lookupIdentifier(field.AD_FieldGroup_ID)),
        fieldGroupType: optionalText(lookupKey(group?.FieldGroupType ?? null)),
        collapsedByDefault: yes(group?.IsCollapsedByDefault),
        includedTabId: idOf(field.Included_Tab_ID),
        advanced: yes(field.IsAdvancedField),
        readOnly: yes(field.IsReadOnly),
        updateable: yes(merged("IsUpdateable")),
        alwaysUpdateable: yes(merged("IsAlwaysUpdateable")),
        mandatory: yes(merged("IsMandatory")),
        key: yes(column.IsKey),
        parent: yes(column.IsParent),
        identifier: yes(column.IsIdentifier),
        encrypted: yes(field.IsEncrypted) || yes(column.IsEncrypted),
        virtual: text(column.ColumnSQL) !== "",
        displayLogic: text(field.DisplayLogic),
        readOnlyLogic: text(merged("ReadOnlyLogic")),
        mandatoryLogic: text(merged("MandatoryLogic")),
        alwaysUpdatableLogic: text(merged("AlwaysUpdatableLogic")),
        defaultValue: text(merged("DefaultValue")),
        callout: text(column.Callout),
        fieldLength: number(column.FieldLength),
        processId: idOf(column.AD_Process_ID),
        placeholder: optionalText(merged("Placeholder")),
        heading: yes(field.IsHeading),
        fieldOnly: yes(field.IsFieldOnly),
        displayLength: number(field.DisplayLength),
        toolbarButton: text(lookupKey(merged("IsToolbarButton"))) || "N",
        quickForm: yes(field.IsQuickForm),
        quickEntry: yes(field.IsQuickEntry),
        selectionColumn: yes(column.IsSelectionColumn),
        seqNoSelection: number(column.SeqNoSelection),
        // The field's IsAllowCopy where it sets one, else the column's; neither read counts as yes.
        allowCopy: !no(merged("IsAllowCopy")),
    };
}

const toValues = (raw: RawObject): Values => {
    const values: Values = {};
    for(const [name, value] of Object.entries(raw)) values[name] = toRecordValue(value);
    return values;
}

const addId = (ids: Set<number>, value: RecordValue) => {
    const id = idOf(value);
    if(id !== undefined) ids.add(id);
}

const idOf = (value: RecordValue | undefined): number | undefined => {
    if(typeof value === "number") return value;
    const id = typeof value === "object" && value !== null ? value.id : undefined;
    return typeof id === "number" ? id : undefined;
}

// A list value's key, such as "M" for WindowType Maintain.
const lookupKey = (value: RecordValue): RecordValue =>
    typeof value === "object" && value !== null ? String(value.id) : value;

const lookupIdentifier = (value: RecordValue): string | undefined =>
    toLookup(value)?.identifier;

// Yes/no columns come as a boolean, or, where the field may leave it to the column (AD_Field's
// IsUpdateable, IsMandatory...), as a Y/N list value.
const yes = (value: RecordValue | undefined): boolean =>
    value === true || (typeof value === "object" && value !== null && value.id === "Y");

const no = (value: RecordValue | undefined): boolean =>
    value === false || (typeof value === "object" && value !== null && value.id === "N");

const text = (value: RecordValue | undefined): string =>
    typeof value === "string" ? value : "";

const optionalText = (value: RecordValue | undefined): string | undefined =>
    typeof value === "string" && value !== "" ? value : undefined;

const number = (value: RecordValue | undefined): number =>
    typeof value === "number" ? value : 0;

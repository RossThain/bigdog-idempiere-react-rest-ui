import {DISPLAY_TYPE, type FieldDefinition} from "../../rest/types";

// A grid column's width in px, as ZK's GridView.setupColumns works it out: by the field's display
// type, widened for its heading, kept between 100 and 300px. Where ZK sizes a column to its content
// (hflex "min"), this uses ZK's own estimate of its heading's width. A width the user set wins.

const MIN_COLUMN_WIDTH = 100;
const MAX_COLUMN_WIDTH = 300;
const MIN_COMBOBOX_WIDTH = 160;
const MIN_NUMERIC_COL_WIDTH = 120;
const YES_NO_WIDTH = 60;
const LINE_WIDTH = 60;
// ZK's estimate of a character's width.
const CHAR_WIDTH = 8;

// iDempiere's DisplayType.isNumeric, isLookup and isText.
const NUMERIC: ReadonlySet<number> = new Set([DISPLAY_TYPE.amount, DISPLAY_TYPE.number, DISPLAY_TYPE.costPrice,
    DISPLAY_TYPE.integer, DISPLAY_TYPE.quantity]);
const LOOKUP: ReadonlySet<number> = new Set([DISPLAY_TYPE.list, DISPLAY_TYPE.payment, DISPLAY_TYPE.table,
    DISPLAY_TYPE.tableUU, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.tableDirUU, DISPLAY_TYPE.search, DISPLAY_TYPE.searchUU,
    DISPLAY_TYPE.radioGroupList, DISPLAY_TYPE.chosenMultipleSelectionTable, DISPLAY_TYPE.chosenMultipleSelectionSearch,
    DISPLAY_TYPE.chosenMultipleSelectionList]);
const TEXT: ReadonlySet<number> = new Set([DISPLAY_TYPE.string, DISPLAY_TYPE.text, DISPLAY_TYPE.textLong,
    DISPLAY_TYPE.json, DISPLAY_TYPE.memo, DISPLAY_TYPE.filePath, DISPLAY_TYPE.fileName, DISPLAY_TYPE.url,
    DISPLAY_TYPE.printerName, DISPLAY_TYPE.singleSelectionGrid, DISPLAY_TYPE.color, DISPLAY_TYPE.multipleSelectionGrid,
    DISPLAY_TYPE.radioGroupList, DISPLAY_TYPE.chosenMultipleSelectionList, DISPLAY_TYPE.chosenMultipleSelectionTable,
    DISPLAY_TYPE.chosenMultipleSelectionSearch, DISPLAY_TYPE.timeZoneId, DISPLAY_TYPE.uuid, DISPLAY_TYPE.recordUU,
    DISPLAY_TYPE.tableDirUU, DISPLAY_TYPE.tableUU, DISPLAY_TYPE.searchUU, DISPLAY_TYPE.imageUrl]);

const clamp = (width: number) => Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, width));

// `index` is the column's place in the grid: ZK never sizes the first column to its content.
export const gridColumnWidth = (field: FieldDefinition, index: number): number => {
    if(field.gridWidth !== undefined) return field.gridWidth;
    const type = field.displayType;
    const headerWidth = (field.name.length + 2) * CHAR_WIDTH;
    const first = index === 0;

    if(type === DISPLAY_TYPE.yesNo) return first ? Math.max(YES_NO_WIDTH, headerWidth) : headerWidth;
    if(NUMERIC.has(type) && field.columnName === "Line") return first ? LINE_WIDTH : headerWidth;

    const typeWidth = NUMERIC.has(type) ? MIN_NUMERIC_COL_WIDTH
        : LOOKUP.has(type) ? MIN_COMBOBOX_WIDTH
        : TEXT.has(type) ? (field.displayLength ?? 0) * CHAR_WIDTH
        : MIN_COLUMN_WIDTH;
    // ZK sizes a column to its content when its heading is wider than its type's least width.
    const toContent = !first && !TEXT.has(type) && headerWidth > typeWidth;
    return toContent ? headerWidth : clamp(Math.max(typeWidth, headerWidth));
}

// ZK's Excel export of a tab (`GridTabXLSXExporter`): the fields the form shows, by their names, with
// the values as shown. Plain TypeScript; the workbook's files are written here and zipped by fflate.

import {strToU8, zipSync} from "fflate";
import {DISPLAY_TYPE, type FieldDefinition, type ModelRecord, type TabDefinition} from "../../rest/types";
import {formatValue, valueKind} from "./fieldValue";

export const xlsxFields = (tab: TabDefinition): FieldDefinition[] => tab.fields.filter((field) => field.displayed
    && !field.encrypted && valueKind(field.displayType) !== "binary"
    && !(field.displayType === DISPLAY_TYPE.button && field.referenceValueId === undefined));

// The cell styles in styles.xml, by position.
const STYLE = { text: 0, header: 1, date: 2, dateTime: 3, integer: 4, quantity: 5, amount: 6 } as const;

const NUMBER_STYLE: Partial<Record<number, number>> = {
    [DISPLAY_TYPE.integer]: STYLE.integer, [DISPLAY_TYPE.quantity]: STYLE.quantity, [DISPLAY_TYPE.number]: STYLE.quantity,
    [DISPLAY_TYPE.amount]: STYLE.amount, [DISPLAY_TYPE.costPrice]: STYLE.amount,
};

const escape = (text: string) => text
    // XML has no way to write these.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const DAY = 86_400_000;
const EPOCH = Date.UTC(1899, 11, 30);

// Excel's date: days since 30 Dec 1899, with no time zone, so the time shown here is the one written.
export const excelDate = (value: string, withTime: boolean): number | undefined => {
    const date = withTime ? new Date(value) : new Date(value.slice(0, 10) + "T00:00:00Z");
    if(Number.isNaN(date.getTime())) return undefined;
    const shown = withTime ? Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds())
        : date.getTime();
    return (shown - EPOCH) / DAY;
}

const textCell = (text: string, style: number) =>
    text === "" ? `<c s="${style}"/>` : `<c s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(text)}</t></is></c>`;

const cell = (field: FieldDefinition, record: ModelRecord): string => {
    const value = record.values[field.columnName];
    const numberStyle = NUMBER_STYLE[field.displayType];
    if(typeof value === "number" && numberStyle !== undefined) return `<c s="${numberStyle}"><v>${value}</v></c>`;
    const kind = valueKind(field.displayType);
    if(typeof value === "string" && (kind === "date" || kind === "dateTime")) {
        const date = excelDate(value, kind === "dateTime");
        if(date !== undefined) return `<c s="${kind === "date" ? STYLE.date : STYLE.dateTime}"><v>${date}</v></c>`;
    }
    return textCell(formatValue(field, value), STYLE.text);
}

// ZK's widths, in characters.
const width = (field: FieldDefinition) => {
    if(NUMBER_STYLE[field.displayType] !== undefined) return 12;
    switch(valueKind(field.displayType)) {
        case "date": return 10;
        case "dateTime": return 18;
        case "yesNo": return 5;
        default: return 20;
    }
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const DOC_RELS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_RELS = "http://schemas.openxmlformats.org/package/2006/relationships";
const SHEET_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";

// Built-in formats: 14 short date, 22 date and time, both in the reader's own locale.
const STYLES = `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="3">`
    + '<numFmt numFmtId="164" formatCode="#,##0;[Red]\\-#,##0"/><numFmt numFmtId="165" formatCode="#,##0.############;[Red]\\-#,##0.############"/>'
    + '<numFmt numFmtId="166" formatCode="#,##0.00##########;[Red]\\-#,##0.00##########"/></numFmts>'
    + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
    + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
    + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1"/></xf>'
    + [14, 22, 164, 165, 166].map((format) => `<xf numFmtId="${format}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join("")
    + "</cellXfs></styleSheet>";

// Excel allows 31 characters in a sheet's name, and not these.
const sheetName = (name: string) => name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31).trim() || "Sheet1";

export const sheetXml = (fields: FieldDefinition[], records: ModelRecord[]): string => {
    const rows = [fields.map((field) => textCell(field.name, STYLE.header)), ...records.map((record) => fields.map((field) => cell(field, record)))];
    return `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0">`
        // The field names stay in view.
        + '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
        + `<cols>${fields.map((field, index) => `<col min="${index + 1}" max="${index + 1}" width="${width(field)}" customWidth="1"/>`).join("")}</cols>`
        + `<sheetData>${rows.map((cells) => `<row>${cells.join("")}</row>`).join("")}</sheetData></worksheet>`;
}

export const toXlsx = (name: string, fields: FieldDefinition[], records: ModelRecord[]): Uint8Array<ArrayBuffer> => zipSync({
    "[Content_Types].xml": strToU8(`${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
        + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
        + `<Override PartName="/xl/workbook.xml" ContentType="${SHEET_TYPE}.sheet.main+xml"/>`
        + `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${SHEET_TYPE}.worksheet+xml"/>`
        + `<Override PartName="/xl/styles.xml" ContentType="${SHEET_TYPE}.styles+xml"/></Types>`),
    "_rels/.rels": strToU8(`${XML}<Relationships xmlns="${PACKAGE_RELS}"><Relationship Id="rId1" Type="${DOC_RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`${XML}<workbook xmlns="${MAIN}" xmlns:r="${DOC_RELS}"><sheets><sheet name="${escape(sheetName(name))}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`${XML}<Relationships xmlns="${PACKAGE_RELS}"><Relationship Id="rId1" Type="${DOC_RELS}/worksheet" Target="worksheets/sheet1.xml"/>`
        + `<Relationship Id="rId2" Type="${DOC_RELS}/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(STYLES),
    "xl/worksheets/sheet1.xml": strToU8(sheetXml(fields, records)),
}) as Uint8Array<ArrayBuffer>;

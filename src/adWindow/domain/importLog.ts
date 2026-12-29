import {t} from "../../registry/translate";
// The file iDempiere's CSV importer (GridTabCSVImporter) answers with: the imported file with one
// more column. That is _ERROR_ when its check before importing found a mistake, and then nothing was
// imported; else _LOG_, with what became of each row.
export interface ImportLog {
    // The check failed: no row was imported.
    refused: boolean;
    rowCount: number;
    // Rows whose log says they were inserted or updated.
    importedCount: number;
    // The others with something to say, or, in a log, nothing at all. `line` counts the rows from 1,
    // the header left out.
    problems: { line: number; message: string }[];
}

// The rows of a CSV file. The importer puts its messages in quotes without doubling the quotes in
// them, so a quote only ends a value in front of a separator or the end of the line.
export const parseCsv = (text: string, separator: string, quote: string): string[][] => {
    const rows: string[][] = [];
    let row: string[] = [];
    let value = "";
    let quoted = false;
    const endRow = () => {
        row.push(value);
        // An empty line isn't a row.
        if(row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
        value = "";
    };
    for(let index = text.startsWith("\ufeff") ? 1 : 0; index < text.length; index++) {
        const char = text[index];
        const next = text[index + 1];
        if(quoted) {
            if(char !== quote) value += char;
            else if(next === quote) {
                value += quote;
                index++;
            }
            else if(next === undefined || next === separator || next === "\n" || next === "\r") quoted = false;
            else value += char;
        }
        else if(char === quote && value === "") quoted = true;
        else if(char === separator) {
            row.push(value);
            value = "";
        }
        else if(char === "\n") endRow();
        else if(char !== "\r") value += char;
    }
    if(value !== "" || row.length > 0) endRow();
    return rows;
}

// `done` is what the importer writes for a row it saved: the messages Inserted and Updated, in the
// user's language.
export const readImportLog = (text: string, separator: string, quote: string, done: string[]): ImportLog => {
    const [ header = [], ...rows ] = parseCsv(text, separator, quote);
    const refused = header[header.length - 1] === "_ERROR_";
    const logs = rows.map((row) => row[row.length - 1].trim().replace(/\s*\/$/, ""));
    // A row can log several tabs: `<C_Order>: Inserted … / <C_OrderLine>: Error …`. One taken back for
    // another row's error says RolledBack instead of Inserted.
    const saved = (log: string) => log.startsWith("<")
        && log.split(" / ").every((part) => !part.startsWith("<") || done.some((word) => part.includes(`>: ${word} `)));
    return {
        refused,
        rowCount: rows.length,
        importedCount: refused ? 0 : logs.filter(saved).length,
        problems: logs.flatMap((log, index) => (refused ? log === "" : saved(log)) ? []
            : [{ line: index + 1, message: log || t("Nothing to import in this row") }]),
    };
}

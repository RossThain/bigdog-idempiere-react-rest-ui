import {describe, expect, it} from "vitest";
import {parseCsv, readImportLog} from "./importLog";

const DONE = ["Inserted", "Updated"];

describe("parseCsv", () => {
    it("reads quoted values, with separators, doubled quotes and line ends in them", () => {
        expect(parseCsv('a,"b,c","d ""e""","f\ng",""\r\n1,2,3,4,5\n', ",", '"'))
            .toEqual([["a", "b,c", 'd "e"', "f\ng", ""], ["1", "2", "3", "4", "5"]]);
    });

    it("keeps the quotes the importer leaves in its messages", () => {
        expect(parseCsv('x;"<T>: Error no "Name" given / "\n', ";", '"')).toEqual([["x", '<T>: Error no "Name" given / ']]);
    });
});

describe("readImportLog", () => {
    it("counts the rows saved and lists the others", () => {
        const log = 'Name,_LOG_\nA,"<C_Greeting>: Inserted MGreeting[1-A] / "\n,""\nB,"<C_Greeting>: Error Save Error (Duplicate) / "\n';
        expect(readImportLog(log, ",", '"', DONE)).toEqual({ refused: false, rowCount: 3, importedCount: 1, problems: [
            { line: 2, message: "Nothing to import in this row" },
            { line: 3, message: "<C_Greeting>: Error Save Error (Duplicate)" },
        ] });
    });

    it("doesn't count a row whose detail failed, or one rolled back", () => {
        const log = 'Name,_LOG_\nA,"<C_Order>: Inserted X[1] / <C_OrderLine>: Error no product / "\nB,"<C_Order>: RolledBack X[2] / "\n';
        expect(readImportLog(log, ",", '"', DONE).importedCount).toBe(0);
    });

    it("imports nothing when the check found errors, and lists only the rows that have them", () => {
        expect(readImportLog('Name,_ERROR_\nA,""\nB,"Name: too long"\n', ",", '"', DONE))
            .toEqual({ refused: true, rowCount: 2, importedCount: 0, problems: [{ line: 2, message: "Name: too long" }] });
    });
});

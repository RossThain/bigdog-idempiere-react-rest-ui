import {describe, expect, it} from "vitest";
import {currentPlace, currentRecord, joinPage, keepNear, pageBeside, sideNeeded, withoutRecords, type TabRecords} from "./tabRecords";
import type {RecordPage} from "../../rest/windowRecords";

const TOTAL = 387;

// The records at places `from` up to `to`, each one's id its place counted from 1.
const loaded = (from: number, to: number, rowCount = TOTAL): RecordPage => ({
    records: Array.from({ length: to - from }, (_, index) => ({ id: from + index + 1, values: {} })),
    start: from, rowCount, pageCount: 4, pageNo: Math.floor(from / 100), pageSize: 100,
});
const serverPage = (pageNo: number) => loaded(pageNo * 100, Math.min((pageNo + 1) * 100, TOTAL));
const at = (page: RecordPage, row: number): TabRecords => ({ page, query: {}, loading: false, row });
const span = ({ page }: TabRecords) => [page!.records[0].id, page!.records.at(-1)!.id];

describe("sideNeeded", () => {
    it("asks for the next page from record 91, not before", () => {
        expect(sideNeeded(loaded(0, 100), 89, 89)).toBeUndefined();
        expect(sideNeeded(loaded(0, 100), 90, 90)).toBe("after");
    });

    it("asks for the page before near the start, and for nothing at either end of all the records", () => {
        expect(sideNeeded(loaded(100, 300), 109, 109)).toBe("before");
        expect(sideNeeded(loaded(100, 300), 110, 110)).toBeUndefined();
        expect(sideNeeded(loaded(0, 100), 0, 5)).toBeUndefined();
        expect(sideNeeded(loaded(200, 387), 380, 386)).toBeUndefined();
    });
});

describe("walking through the records", () => {
    // What the window does as each record becomes current.
    const walk = (records: TabRecords, by: 1 | -1, until: number) => {
        let most = 0;
        while(currentPlace(records) !== until) {
            records = { ...records, row: records.row + by };
            const place = currentPlace(records);
            expect(currentRecord(records)?.id).toBe(place + 1);
            records = keepNear(records, place);
            const side = sideNeeded(records.page!, place, place);
            if(side) records = joinPage(records, serverPage(pageBeside(records.page!, side)!), side);
            most = Math.max(most, records.page!.records.length);
        }
        return { records, most };
    };

    it("passes every record in order both ways, holding at most three pages", () => {
        const down = walk(at(loaded(0, 100), 0), 1, TOTAL - 1);
        expect(down.most).toBe(300);
        expect(span(down.records)).toEqual([201, 387]);
        const up = walk(down.records, -1, 0);
        expect(up.most).toBeLessThanOrEqual(300);
        expect(span(up.records)[0]).toBe(1);
    });

    it("lets the first page go at record 201", () => {
        expect(span(walk(at(loaded(0, 100), 0), 1, 199).records)).toEqual([1, 300]);
        expect(span(walk(at(loaded(0, 100), 0), 1, 200).records)).toEqual([101, 300]);
    });
});

describe("a current record scrolled away from", () => {
    it("stays current with its place, and is found again when its page is back", () => {
        const away = keepNear(at(loaded(0, 300), 4), 250);
        expect(away).toMatchObject({ row: -1, away: { place: 4 } });
        expect(currentRecord(away)?.id).toBe(5);
        const back = joinPage(away, serverPage(0), "before");
        expect(back).toMatchObject({ row: 4, away: undefined });
    });

    it("keeps its row as pages come and go before it", () => {
        expect(currentRecord(keepNear(at(loaded(0, 300), 250), 250))?.id).toBe(251);
        expect(currentRecord(joinPage(at(loaded(100, 300), 50), serverPage(0), "before"))?.id).toBe(151);
    });
});

describe("withoutRecords", () => {
    it("then reads the records that moved up, missing none", () => {
        const left = withoutRecords(at(loaded(0, 100), 1), [1, 2, 3]);
        expect(left).toMatchObject({ row: 1, page: { rowCount: 384 } });
        expect(pageBeside(left.page!, "after")).toBe(0);
        // The server's first page now ends at 103.
        const joined = joinPage(left, { ...loaded(3, 103, 384), start: 0 }, "after");
        expect(span(joined)).toEqual([4, 103]);
        expect(joined.page!.records).toHaveLength(100);
    });

    it("moves on from a deleted last record, and has none when all went", () => {
        expect(withoutRecords(at(loaded(0, 3, 3), 2), [3]).row).toBe(1);
        expect(withoutRecords(at(loaded(0, 2, 2), 0), [1, 2])).toMatchObject({ row: -1, page: { rowCount: 0 } });
    });

    it("keeps a current record that is away", () => {
        const away: TabRecords = { ...at(loaded(0, 200), -1), away: { record: { id: 300, values: {} }, place: 299 } };
        expect(withoutRecords(away, [1, 2])).toMatchObject({ row: -1, away: { place: 297 } });
    });
});

describe("joinPage", () => {
    it("takes the count of what is there when nothing more is found", () => {
        expect(joinPage(at(loaded(0, 100), 0), { ...serverPage(1), records: [] }, "after").page!.rowCount).toBe(100);
    });
});

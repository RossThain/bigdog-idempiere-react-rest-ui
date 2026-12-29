// A tab's loaded records, the query that loaded them and which one is current: what a grid shows.
// The server gives a tab's records a page at a time. A window keeps the page being looked at and the
// ones on each side of it: more load near either end, and those further away are let go.

import type {ModelRecord} from "../../rest/types";
import type {RecordPage, TabQuery} from "../../rest/windowRecords";

export interface TabRecords {
    // The loaded records: a page the server gave, or several that follow each other.
    page: RecordPage | null;
    query: TabQuery;
    loading: boolean;
    error?: string;
    // The current record's place in `page.records`; -1 when there is none, or it is `away`.
    row: number;
    // The current record and its place in all the tab's, when it isn't among those loaded.
    away?: { record: ModelRecord; place: number };
    // Changes when the tab is read anew, not when more of it loads: what is ticked holds until then.
    read?: number;
}

export type Side = "before" | "after";

// How near an end of the loaded records the next page is asked for.
const NEAR = 10;

export const pageSizeOf = (page: RecordPage) => Math.max(page.pageSize, 1);

const endOf = (page: RecordPage) => page.start + page.records.length;

// The current record, loaded or away.
export const currentRecord = ({ page, row, away }: TabRecords): ModelRecord | undefined =>
    away ? away.record : page && row >= 0 ? page.records[row] : undefined;

// The current record's place in all the tab's records, from 0; -1 when there is none.
export const currentPlace = ({ page, row, away }: TabRecords): number =>
    away ? away.place : page && row >= 0 ? page.start + row : -1;

// The page to ask for on one side of the loaded records. It is worked out from where they end, so
// after a delete it is the page already partly loaded, which now has records that moved up into it.
export const pageBeside = (page: RecordPage, side: Side): number | undefined => {
    if(side === "after") return endOf(page) < page.rowCount ? Math.floor(endOf(page) / pageSizeOf(page)) : undefined;
    return page.start > 0 ? Math.floor((page.start - 1) / pageSizeOf(page)) : undefined;
}

// The side that needs more, with the records at places `first` to `last` in view.
export const sideNeeded = (page: RecordPage, first: number, last: number): Side | undefined => {
    if(last >= endOf(page) - NEAR && pageBeside(page, "after") !== undefined) return "after";
    if(first < page.start + NEAR && pageBeside(page, "before") !== undefined) return "before";
    return undefined;
}

// Joins the page found on one side to the loaded records, leaving out what they already have.
export const joinPage = (records: TabRecords, found: RecordPage, side: Side): TabRecords => {
    const { page, row, away } = records;
    if(!page) return records;
    const known = new Set(page.records.map((record) => record.id));
    const added = found.records.filter((record) => record.id === undefined || !known.has(record.id));
    const list = side === "after" ? [...page.records, ...added] : [...added, ...page.records];
    // Nothing more on that side: other users deleted what was there.
    const start = side === "after" ? page.start : added.length > 0 ? Math.max(page.start - added.length, 0) : 0;
    const rowCount = side === "after" && added.length === 0 ? start + list.length : found.rowCount;
    const back = away ? list.findIndex((record) => record.id === away.record.id) : -1;
    return {
        ...records,
        page: { ...page, records: list, start, rowCount },
        row: back >= 0 ? back : row >= 0 && side === "before" ? row + added.length : row,
        away: back >= 0 ? undefined : away,
    };
}

// Lets go of the pages further than one from the record at `place`. The same object when there are none.
export const keepNear = (records: TabRecords, place: number): TabRecords => {
    const { page, row } = records;
    if(!page) return records;
    const size = pageSizeOf(page);
    const pageNo = Math.floor(place / size);
    const from = Math.max(page.start, (pageNo - 1) * size);
    const to = Math.min(endOf(page), (pageNo + 2) * size);
    if(from >= to || (from === page.start && to === endOf(page))) return records;
    const current = row >= 0 ? page.start + row : -1;
    const kept = current >= from && current < to;
    return {
        ...records,
        page: { ...page, records: page.records.slice(from - page.start, to - page.start), start: from },
        row: kept ? current - from : -1,
        away: current >= 0 && !kept ? { record: page.records[row], place: current } : records.away,
    };
}

// Takes deleted records out. The next one becomes current when the current one went.
export const withoutRecords = (records: TabRecords, deleted: number[]): TabRecords => {
    const { page, row, away } = records;
    if(!page) return records;
    const list = page.records.filter((record) => !deleted.includes(record.id));
    const stillAway = away && !deleted.includes(away.record.id) ? away : undefined;
    const goneBefore = stillAway && stillAway.place >= page.start ? page.records.length - list.length : 0;
    return {
        ...records,
        page: { ...page, records: list, rowCount: Math.max(page.rowCount - deleted.length, 0) },
        row: away || list.length === 0 ? -1 : Math.min(Math.max(row, 0), list.length - 1),
        away: stillAway && { ...stillAway, place: stillAway.place - goneBefore },
    };
}

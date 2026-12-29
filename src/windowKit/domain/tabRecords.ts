// A tab's loaded page of records, the query that loaded it and which row is current: what a
// grid shows.

import type {RecordPage, TabQuery} from "../../rest/windowRecords";

export interface TabRecords {
    page: RecordPage | null;
    query: TabQuery;
    loading: boolean;
    error?: string;
    // The current record's place in `page.records`; -1 when there is none.
    row: number;
}

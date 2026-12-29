import type {RecordValues} from "../../windowKit/domain/fieldValue";
import {useEffect, useRef, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import type {Context} from "../../env/context";
import {getWindowDefinition} from "../../rest/window";
import {orderDocType, orderTypeContext} from "./dependentInfo";
import {inheritedDefaults, withLiteralDefaults} from "../../windowKit/domain/literalDefaults";
import {
    deleteTabRecord,
    addHiddenValues,
    getTabRecord,
    getTabRecords,
    writeTabRecord,
    type ParentRecord,
    type RecordPage,
    type RecordTarget,
    type TabQuery,
} from "../../rest/windowRecords";
import {
    currentPlace,
    currentRecord,
    joinPage,
    keepNear,
    pageBeside,
    pageSizeOf,
    sideNeeded,
    withoutRecords,
    type Side,
    type TabRecords,
} from "../../windowKit/domain/tabRecords";
import type {ModelRecord, RecordValue, WindowDefinition} from "../../rest/types";
import {
    applyServerValues,
    sentValues,
    childTabIndexes,
    createWindowState,
    isDirty,
    newRecord,
    parentTabIndex,
    refreshRecord,
    sameValue,
    setRecord,
    setValue,
    tabChain,
    undo,
    withEmptied,
    type WindowState,
} from "./windowState";
import {loadGridLayouts, opensAsForm} from "./gridLayouts";
import {recordChanged} from "./useRecentItems";
import {copiedValues} from "./copyRecord";
import {zoomPath, zoomTab} from "./zoomPath";
import {getLinkedId} from "../../rest/zoom";
import {t} from "../../registry/translate";

// An open window: its definition, the records each tab has loaded, the current record of each, and
// which tab is shown. As in ZK, one tab is shown at a time with its detail tabs below it; moving
// into a detail tab shows it in its parent's place.

export type ViewMode = "grid" | "form";

// What ZK's status line says after each action: the English text of its AD_Messages (Inserted, Saved,
// Ignored, Refreshed, Deleted).
const STATUS = {
    inserted: "Inserted",
    saved: "Record saved",
    ignored: "Changes ignored",
    refreshed: "Data requeried",
    deleted: "Deleted",
} as const;

export interface WindowView {
    state: WindowState;
    records: TabRecords[];
    // The tab shown.
    current: number;
    // The detail tab shown below it, if it has any.
    detail?: number;
    view: ViewMode;
    // The last save, delete or callout's result, shown until the next one.
    message?: { text: string; error: boolean };
    // A save or delete is running.
    busy: boolean;
}

const NO_RECORDS: TabRecords = { page: null, query: {}, loading: false, row: -1 };

// The record a zoom opens the window at: a record of a table one of its tabs shows.
export interface ZoomRecord {
    tableId: number;
    id: number;
}

// The values of the records above a tab's, a nearer one's over a further one's.
const valuesAbove = (state: WindowState, tabIndex: number): RecordValues =>
    Object.assign({}, ...tabChain(state.definition, tabIndex).slice(1).reverse().map((index) => state.tabs[index].values));

// `zoom` opens the window at that record, as a form, each tab above it showing only its record, as
// ZK's zoom does. When the record's parents can't be found, the window opens as usual.
// `filter` shows only those records in the first tab (an OData $filter), as ZK opens a window with
// an MQuery.
// `startEmpty` reads no records, for a window opened on a new one, as ZK opens it with a query that
// finds nothing: records arriving later would take the new one's place.
export const useWindow = (windowId: number | undefined, windowContext: Context, zoom?: ZoomRecord, filter?: string,
                          startEmpty = false) => {
    const [ view, setView ] = useState<WindowView | null>(null);
    const [ loadError, setLoadError ] = useState<string>();
    const latest = useRef<WindowView | null>(null);
    // The last request sent per tab, so an older answer arriving late is ignored.
    const requests = useRef<number[]>([]);

    const update = (change: (current: WindowView) => WindowView) => {
        if(!latest.current) return;
        latest.current = change(latest.current);
        setView(latest.current);
    };

    const records = (tabIndex: number) => latest.current?.records[tabIndex] ?? NO_RECORDS;

    const setTabRecords = (tabIndex: number, change: (records: TabRecords) => TabRecords) => update((current) => {
        const records = [...current.records];
        records[tabIndex] = change(records[tabIndex]);
        return { ...current, records };
    });

    // The last callouts asked for per tab: an answer to older ones is ignored, as is one for a record
    // the tab has since left.
    const calloutRequests = useRef<number[]>([]);
    const dropCallouts = (tabIndex: number) => { calloutRequests.current[tabIndex] = (calloutRequests.current[tabIndex] ?? 0) + 1; };

    // Counts the times a tab was read anew, or lost records: see TabRecords.read.
    const reads = useRef(0);

    // Shows a tab's current record as it was saved, and empties the tabs below it.
    const showCurrent = (tabIndex: number) => {
        dropCallouts(tabIndex);
        update((current) => {
            const record = currentRecord(current.records[tabIndex]) ?? null;
            const records = [...current.records];
            const { tabs } = current.state.definition;
            for(let index = tabIndex + 1; index < tabs.length && tabs[index].tabLevel > tabs[tabIndex].tabLevel; index++) {
                records[index] = NO_RECORDS;
            }
            return { ...current, records, state: setRecord(current.state, tabIndex, record) };
        });
        const current = latest.current;
        if(current && current.current === tabIndex && current.detail !== undefined) load(current.detail, {});
    };

    // Makes one of the loaded records of a tab current.
    const showRow = (tabIndex: number, row: number) => {
        setTabRecords(tabIndex, (tabRecords) =>
            ({ ...tabRecords, row: tabRecords.page?.records[row] ? row : -1, away: undefined }));
        showCurrent(tabIndex);
        const place = currentPlace(records(tabIndex));
        if(place >= 0) keepAround(tabIndex, place, place);
    };

    const readPage = (current: WindowView, tabIndex: number, query: TabQuery) => {
        const { definition } = current.state;
        const tab = definition.tabs[tabIndex];
        return runEnvRequest(async (authToken) => {
            const page = await getTabRecords(authToken, definition.slug, tab.slug, tab.keyColumnName, parentOf(current, tabIndex), query);
            return { ...page, records: await addHiddenValues(authToken, tab, page.records) };
        });
    };

    // The page being added to each tab's records, one at a time.
    const extending = useRef<(Promise<void> | undefined)[]>([]);

    // Loads the page on one side of a tab's records, if there is one. Not under a new record, whose row
    // is last in the grid.
    const extend = (tabIndex: number, side: Side): Promise<void> => {
        const running = extending.current[tabIndex];
        if(running) return running;
        const current = latest.current;
        const { page, query, loading } = records(tabIndex);
        const pageNo = page ? pageBeside(page, side) : undefined;
        if(!current || !page || loading || pageNo === undefined || current.state.tabs[tabIndex].isNew) return Promise.resolve();
        const requestId = requests.current[tabIndex];
        const edge = ({ start, records: list }: RecordPage) => side === "before" ? start : start + list.length;
        const added = readPage(current, tabIndex, { ...query, pageNo })
            .then((found) => {
                // Not when the tab was read again, or that end of it changed, in the meantime.
                const now = records(tabIndex).page;
                if(requests.current[tabIndex] !== requestId || !now || edge(now) !== edge(page)) return;
                setTabRecords(tabIndex, (tabRecords) => joinPage(tabRecords, found, side));
            })
            .catch((error: unknown) => {
                if(requests.current[tabIndex] !== requestId) return;
                update((value) => ({ ...value, message: { text: idempiere.restError(error).message, error: true } }));
            })
            .finally(() => { extending.current[tabIndex] = undefined; });
        extending.current[tabIndex] = added;
        return added;
    };

    // With the records at these places in view: loads more when they are near an end of those loaded,
    // and lets go of the ones far from them.
    const keepAround = (tabIndex: number, first: number, last: number) => {
        const tabRecords = records(tabIndex);
        if(!tabRecords.page || tabRecords.loading || latest.current?.state.tabs[tabIndex].isNew) return;
        const kept = keepNear(tabRecords, Math.floor((first + last) / 2));
        if(kept !== tabRecords) setTabRecords(tabIndex, () => kept);
        const side = sideNeeded(kept.page!, first, last);
        if(side) extend(tabIndex, side);
    };

    // Makes the record at a place among all the tab's current, loading its page when it isn't there.
    // False when there is no such record.
    const goTo = async (tabIndex: number, place: number): Promise<boolean> => {
        // A page may be on its way for the other side first.
        for(let tries = 0; tries < 3; tries++) {
            const { page } = records(tabIndex);
            if(!page || place < 0 || place >= page.rowCount) return false;
            const row = place - page.start;
            if(row >= 0 && row < page.records.length) {
                showRow(tabIndex, row);
                return true;
            }
            if(row !== -1 && row !== page.records.length) break;
            await extend(tabIndex, row < 0 ? "before" : "after");
        }
        await loadAt(tabIndex, place, true);
        return true;
    };

    // Reads the tab again from the page a place is in, the record there current.
    const loadAt = (tabIndex: number, place: number, sameRead = false): Promise<void> => {
        const { page, query } = records(tabIndex);
        const size = page ? pageSizeOf(page) : 1;
        const from = page ? Math.max(place, 0) : 0;
        return load(tabIndex, { ...query, pageNo: Math.floor(from / size) }, from % size, sameRead);
    };

    // Reads a page of the tab in place of its records, and makes the record at `row` of it current.
    // `sameRead`: it is a move among the same records, so what is ticked holds.
    // Resolves once the records are shown (or failed to read).
    const load = (tabIndex: number, query: TabQuery, row = 0, sameRead = false): Promise<void> => {
        const current = latest.current;
        if(!current) return Promise.resolve();
        const { definition } = current.state;

        const parentIndex = parentTabIndex(definition, tabIndex);
        if(parentIndex !== undefined) {
            const record = current.state.tabs[parentIndex].saved;
            if(!record) {
                setTabRecords(tabIndex, () => ({ ...NO_RECORDS, query }));
                return Promise.resolve();
            }
        } else if(tabIndex !== 0) {
            const text = "Only the first tab of a window can be read without a parent record";
            setTabRecords(tabIndex, () => ({ ...NO_RECORDS, query, error: text }));
            update((value) => ({ ...value, message: { text, error: true } }));
            return Promise.resolve();
        }

        const requestId = (requests.current[tabIndex] ?? 0) + 1;
        requests.current[tabIndex] = requestId;
        setTabRecords(tabIndex, (records) => ({ ...records, query, loading: true, error: undefined }));
        return readPage(current, tabIndex, query)
            .then((page) => {
                if(requests.current[tabIndex] !== requestId) return;
                setTabRecords(tabIndex, (records) => ({ ...records, page, loading: false,
                    read: sameRead && records.read !== undefined ? records.read : ++reads.current }));
                const count = page.records.length;
                showRow(tabIndex, Math.min(row, count - 1));
            })
            .catch((error: unknown) => {
                if(requests.current[tabIndex] !== requestId) return;
                const text = idempiere.restError(error).message;
                setTabRecords(tabIndex, (records) => ({ ...records, loading: false, error: text }));
                update((value) => ({ ...value, message: { text, error: true } }));
            });
    };

    // Shows one record of a detail tab among its siblings. The windows endpoints ignore `$filter` on a
    // detail tab, so its pages are read until the record is found. False when it isn't there.
    const showRecord = async (tabIndex: number, id: number): Promise<boolean> => {
        for(let pageNo = 0; ; pageNo++) {
            await load(tabIndex, { pageNo });
            const page = latest.current?.records[tabIndex].page;
            if(!page) return false;
            const row = page.records.findIndex((record) => record.id === id);
            if(row >= 0) {
                showRow(tabIndex, row);
                return true;
            }
            if(pageNo >= page.pageCount - 1) return false;
        }
    };

    // The record above a tab, as the windows endpoints address it; undefined for the first tab.
    const parentOf = (current: WindowView, tabIndex: number): ParentRecord | undefined => {
        const parentIndex = parentTabIndex(current.state.definition, tabIndex);
        const record = parentIndex === undefined ? null : current.state.tabs[parentIndex].saved;
        return parentIndex === undefined || !record ? undefined
            : { tabSlug: current.state.definition.tabs[parentIndex].slug, recordId: record.id };
    };

    // Where a tab's current record is written: itself, or a new record under its parent.
    const targetOf = (current: WindowView, tabIndex: number): RecordTarget => {
        const tab = current.state.tabs[tabIndex];
        const { slug } = current.state.definition.tabs[tabIndex];
        return tab.saved && !tab.isNew ? { tabSlug: slug, recordId: tab.saved.id } : { tabSlug: slug, parent: parentOf(current, tabIndex) };
    };

    // What a write sends: what the user set. The server applies its defaults (for a new record) and
    // runs the callouts of those fields, which set the rest as they did in the dry runs.
    const valuesToSend = (current: WindowView, tabIndex: number) =>
        sentValues(current.state.definition.tabs[tabIndex].fields, current.state.tabs[tabIndex]);

    const write = (tabIndex: number, save: boolean, docAction?: string): Promise<ModelRecord> => {
        const current = latest.current!;
        const { definition } = current.state;
        const tab = definition.tabs[tabIndex];
        return runEnvRequest((authToken) => writeTabRecord(authToken, definition.slug, targetOf(current, tabIndex),
            valuesToSend(current, tabIndex), save, tab.keyColumnName, docAction));
    };

    const showError = (error: unknown) =>
        update((current) => ({ ...current, busy: false, message: { text: idempiere.restError(error).message, error: true } }));

    // Runs a dry run so the server's callouts fill in what follows from the change.
    const runCallouts = (tabIndex: number) => {
        dropCallouts(tabIndex);
        const requestId = calloutRequests.current[tabIndex];
        write(tabIndex, false)
            .then((record) => {
                if(calloutRequests.current[tabIndex] !== requestId) return;
                update((current) => ({ ...current, state: applyServerValues(current.state, tabIndex,
                    withEmptied(current.state, tabIndex, record.values)) }));
            })
            .catch((error: unknown) => { if(calloutRequests.current[tabIndex] === requestId) showError(error); });
    };

    // Puts a saved record in the tab's page: in its row, or last when it is new, where the grid
    // showed it while it was edited.
    const putInPage = (tabIndex: number, record: ModelRecord, wasNew: boolean) => setTabRecords(tabIndex, (records) => {
        const page = records.page ?? { records: [], rowCount: 0, pageCount: 1, pageNo: 0, pageSize: 100, start: 0 };
        if(!wasNew && records.away) return { ...records, away: { ...records.away, record } };
        const list = [...page.records];
        if(wasNew || records.row < 0) list.push(record);
        else list[records.row] = record;
        return {
            ...records,
            page: { ...page, records: list, rowCount: page.rowCount + (wasNew ? 1 : 0) },
            row: wasNew || records.row < 0 ? list.length - 1 : records.row,
            away: undefined,
        };
    });

    // Reads the records above a tab again after it saved or deleted, as ZK refreshes the parent:
    // an order's totals and status follow its lines.
    const refreshParents = (tabIndex: number) => {
        const current = latest.current;
        if(!current) return;
        const { definition } = current.state;
        for(let index = parentTabIndex(definition, tabIndex); index !== undefined; index = parentTabIndex(definition, index)) {
            const tab = definition.tabs[index];
            const saved = current.state.tabs[index].saved;
            if(!saved) continue;
            const parentIndex = index;
            runEnvRequest(async (authToken) => {
                const record = await getTabRecord(authToken, definition.slug, tab.slug, saved.id, tab.keyColumnName);
                return (await addHiddenValues(authToken, tab, [record]))[0];
            })
                .then((record) => {
                    update((value) => ({ ...value, state: refreshRecord(value.state, parentIndex, record) }));
                    setTabRecords(parentIndex, (records) => records.page ? {
                        ...records,
                        page: { ...records.page, records: records.page.records.map((row) => row.id === record.id ? record : row) },
                        away: records.away?.record.id === record.id ? { ...records.away, record } : records.away,
                    } : records);
                })
                .catch(() => undefined);
        }
    };

    // The record of the window's first tab goes in the user's recent items, whichever tab was saved, as
    // ZK's does.
    const addToRecentItems = (tabIndex: number) => {
        const { definition, tabs } = latest.current!.state;
        const top = tabChain(definition, tabIndex).at(-1)!;
        const saved = tabs[top].saved;
        if(!saved) return;
        const { id: tabId, tableId } = definition.tabs[top];
        recordChanged({ tableId, recordId: saved.id, recordUid: saved.uid, windowId: definition.id, tabId });
    };

    // Saves the tab's record: its changes, or the whole of a new one. True once saved.
    // With a document action, the server saves and then runs it (Complete, Close, Void...).
    const saveRecord = (tabIndex: number, docAction?: string): Promise<boolean> => {
        const current = latest.current;
        if(!current) return Promise.resolve(false);
        const tab = current.state.tabs[tabIndex];
        if(!isDirty(tab) && !tab.isNew && !docAction) return Promise.resolve(true);
        const wasNew = tab.isNew;
        update((value) => ({ ...value, busy: true, message: undefined }));
        const tabDefinition = current.state.definition.tabs[tabIndex];
        return write(tabIndex, true, docAction)
            .then((record) => runEnvRequest((authToken) => addHiddenValues(authToken, tabDefinition, [record])))
            .then(([record]) => {
                putInPage(tabIndex, record, wasNew);
                const status = record.values.DocStatus;
                const text = docAction && typeof status === "object" && status !== null
                    ? `${t("Document status")}: ${status.identifier}` : t(STATUS.saved);
                update((value) => ({ ...value, busy: false, message: { text, error: false } }));
                showCurrent(tabIndex);
                refreshParents(tabIndex);
                addToRecentItems(tabIndex);
                return true;
            })
            .catch((error) => {
                showError(error);
                return false;
            });
    };

    // Several values chosen at once for a field, as ZK's GridTabDataBinder takes them: the first goes in
    // the record, which is saved; then a copy of it is added for each of the others, under the same
    // parent, with that value instead. A copy is what the user set on the record, the server working
    // out the rest from it as it does for any new record (ZK copies every column).
    const editValues = async (tabIndex: number, columnName: string, values: RecordValue[]) => {
        const current = latest.current;
        if(!current || values.length === 0) return;
        update((shown) => ({ ...shown, message: undefined, state: setValue(shown.state, tabIndex, columnName, values[0]) }));
        const base = valuesToSend(latest.current!, tabIndex);
        if(!await saveRecord(tabIndex)) return;
        const { definition } = latest.current!.state;
        const tab = definition.tabs[tabIndex];
        const target: RecordTarget = { tabSlug: tab.slug, parent: parentOf(latest.current!, tabIndex) };
        update((value) => ({ ...value, busy: true }));
        let added = 0;
        try {
            for(const value of values.slice(1)) {
                const record = await runEnvRequest(async (authToken) => {
                    const written = await writeTabRecord(authToken, definition.slug, target, { ...base, [columnName]: value },
                        true, tab.keyColumnName);
                    return (await addHiddenValues(authToken, tab, [written]))[0];
                });
                putInPage(tabIndex, record, true);
                added++;
            }
            update((value) => ({ ...value, busy: false, message: { text: `${t(STATUS.inserted)}: ${added + 1}`, error: false } }));
        } catch(error) {
            showError(error);
        }
        showCurrent(tabIndex);
        refreshParents(tabIndex);
    };

    // The first detail tab, if the tab has any.
    const firstDetail = (state: WindowState, tabIndex: number) => childTabIndexes(state.definition, tabIndex)[0];

    useEffect(() => {
        if(windowId === undefined) return;
        let cancelled = false;
        runEnvRequest((authToken) => getWindowDefinition(authToken, windowId))
            .then(async (definition: WindowDefinition) => {
                await loadGridLayouts(definition.tabs);
                if(cancelled) return;
                const state = createWindowState(definition, windowContext);
                const zoomed = zoom ? zoomTab(definition, zoom.tableId) : -1;
                const first = Math.max(zoomed, 0);
                latest.current = {
                    state,
                    records: definition.tabs.map(() => NO_RECORDS),
                    current: first,
                    detail: firstDetail(state, first),
                    // ZK shows a single row tab, and a zoomed record, as a form.
                    view: zoomed >= 0 || opensAsForm(definition.tabs[first]) ? "form" : "grid",
                    busy: false,
                };
                setView(latest.current);
                const openAsUsual = () => {
                    update((value) => ({ ...value, current: 0, detail: firstDetail(value.state, 0),
                        view: opensAsForm(definition.tabs[0]) ? "form" : "grid" }));
                    // A high volume table waits for Find, as ZK opens its Find window first, unless
                    // the window opened with a query.
                    if(definition.tabs.length > 0 && !startEmpty && (filter !== undefined || !definition.tabs[0].highVolume)) load(0, { filter });
                };
                if(!zoom || zoomed < 0) openAsUsual();
                else {
                    runEnvRequest((authToken) => zoomPath(definition, zoomed, zoom.id,
                        (tableName, id, columnName) => getLinkedId(authToken, tableName, id, columnName)))
                        .catch(() => undefined)
                        .then(async (path) => {
                            if(cancelled) return;
                            if(!path) return openAsUsual();
                            const [ top, ...below ] = path;
                            await load(top.tabIndex, { filter: `${definition.tabs[top.tabIndex].keyColumnName} eq ${top.id}` });
                            for(const step of below) {
                                if(cancelled || !await showRecord(step.tabIndex, step.id)) return;
                            }
                        });
                }
            })
            .catch((error: unknown) => {
                if(!cancelled) setLoadError(idempiere.restError(error).message);
            });
        return () => { cancelled = true; };
        // Loaded once per window; the context it opened with doesn't change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [windowId]);

    // OrderType follows the order's target document type, as ZK sets it when a record is shown.
    const orderTab = view?.state.definition.tabs.findIndex((tab) => tab.tableName === "C_Order") ?? -1;
    const docTypeId = view && orderTab >= 0
        ? orderDocType("C_Order", view.state.tabs[orderTab].values) : undefined;
    useEffect(() => {
        if(docTypeId === undefined) return;
        let cancelled = false;
        orderTypeContext(docTypeId)
            .then((context) => {
                if(!cancelled) update((value) => ({ ...value, state: { ...value.state, context: { ...value.state.context, ...context } } }));
            })
            .catch(() => undefined);
        return () => { cancelled = true; };
    }, [docTypeId]);

    return {
        view,
        loadError,

        selectRow: (tabIndex: number, row: number) => showRow(tabIndex, row),

        // A message on the status line, where every message of the window goes, as ZK's: a newer one
        // replaces it.
        showMessage: (text: string, error = true) => update((value) => ({ ...value, message: { text, error } })),

        // The next or previous record of a tab, the shown one unless given. False when there is none.
        step: (by: 1 | -1, tabIndex = latest.current?.current ?? 0): Promise<boolean> =>
            goTo(tabIndex, currentPlace(records(tabIndex)) + by),

        // The first or last record of a tab, the shown one unless given.
        toEnd: async (end: "first" | "last", tabIndex = latest.current?.current ?? 0) => {
            const { page } = records(tabIndex);
            if(!page || !await goTo(tabIndex, end === "first" ? 0 : page.rowCount - 1)) return;
            // The last page may be a few records only.
            if(end === "last") await extend(tabIndex, "before");
        },

        // A grid shows these rows of the loaded records.
        rowsSeen: (tabIndex: number, first: number, last: number) => {
            const start = records(tabIndex).page?.start ?? 0;
            keepAround(tabIndex, start + first, start + last);
        },

        // Sorts by a column: ascending first, then descending.
        sortBy: (tabIndex: number, columnName: string) => {
            const { query } = records(tabIndex);
            const descending = query.sortColumn === columnName && !query.descending;
            return load(tabIndex, { ...query, sortColumn: columnName, descending, pageNo: 0 });
        },

        // Back to the tab's own order.
        unSort: (tabIndex: number) =>
            load(tabIndex, { ...records(tabIndex).query, sortColumn: undefined, descending: undefined, pageNo: 0 }),

        find: (tabIndex: number, filter: string | undefined) =>
            load(tabIndex, { ...records(tabIndex).query, filter, pageNo: 0 }),

        // Reads the tab again, staying on the same record where it can.
        refresh: (tabIndex: number) => {
            update((value) => ({ ...value, message: { text: t(STATUS.refreshed), error: false } }));
            return loadAt(tabIndex, currentPlace(records(tabIndex)));
        },

        setViewMode: (mode: ViewMode) => update((current) => ({ ...current, view: mode })),

        showDetail: (tabIndex: number) => {
            update((current) => ({ ...current, detail: tabIndex }));
            load(tabIndex, {});
        },

        // A field changed: the value becomes an edit, and a field with a callout asks the server what
        // follows from it.
        editValue: (tabIndex: number, columnName: string, value: RecordValue) => {
            const current = latest.current;
            if(!current) return;
            // A choice can set another field too, which the tab may not have.
            const field = current.state.definition.tabs[tabIndex].fields.find((candidate) => candidate.columnName === columnName);
            if(!field) return;
            update((shown) => ({ ...shown, message: undefined, state: setValue(shown.state, tabIndex, columnName, value) }));
            if(field.callout) runCallouts(tabIndex);
        },

        editValues,

        // The record a field points to has another name now: shown, but no change to this record.
        renameValue: (tabIndex: number, columnName: string, value: RecordValue) => update((shown) =>
            sameValue(value, shown.state.tabs[tabIndex].values[columnName] ?? null)
                ? { ...shown, state: setValue(shown.state, tabIndex, columnName, value, false) } : shown),

        // Starts a new record with the defaults the server gives (a dry run of an empty record),
        // shown as a form; `inGrid` keeps the view as it is, for a new row in a detail tab's grid.
        // `values`: set besides the defaults, sent on save as if typed.
        // Resolves once it is shown, or refused.
        newRecord: (tabIndex: number, inGrid = false, values?: RecordValues): Promise<void> => {
            const current = latest.current;
            if(!current) return Promise.resolve();
            dropCallouts(tabIndex);
            const { definition } = current.state;
            const tab = definition.tabs[tabIndex];
            const target: RecordTarget = { tabSlug: tab.slug, parent: parentOf(current, tabIndex) };
            update((value) => ({ ...value, busy: true, message: undefined }));
            return runEnvRequest((authToken) => writeTabRecord(authToken, definition.slug, target, {}, false, tab.keyColumnName))
                .then((record) => update((value) => ({
                    ...value,
                    busy: false,
                    view: inGrid ? value.view : "form",
                    message: { text: t(STATUS.inserted), error: false },
                    state: newRecord(value.state, tabIndex, withLiteralDefaults(tab.fields, record.values), values,
                        inheritedDefaults(tab.fields, record.values, valuesAbove(value.state, tabIndex))),
                })))
                .catch(showError);
        },

        // ZK's Copy Record: a new record with the tab's current record's values, as far as they may
        // be copied (copiedValues); the rest are the new record's defaults.
        copyRecord: (tabIndex: number) => {
            const current = latest.current;
            const from = current?.state.tabs[tabIndex].saved;
            if(!current || !from) return;
            const { definition } = current.state;
            const tab = definition.tabs[tabIndex];
            const copied = copiedValues(tab, from.values);
            const target: RecordTarget = { tabSlug: tab.slug, parent: parentOf(current, tabIndex) };
            update((value) => ({ ...value, busy: true, message: undefined }));
            runEnvRequest((authToken) => writeTabRecord(authToken, definition.slug, target, {}, false, tab.keyColumnName))
                .then((record) => update((value) => ({
                    ...value,
                    busy: false,
                    view: "form",
                    message: { text: t(STATUS.inserted), error: false },
                    state: newRecord(value.state, tabIndex, withLiteralDefaults(tab.fields, record.values), copied,
                        inheritedDefaults(tab.fields, record.values, valuesAbove(value.state, tabIndex))),
                })))
                .catch(showError);
        },

        save: saveRecord,

        // Drops the tab's edits; a new record goes, and the record shown before it comes back.
        undo: (tabIndex: number) => {
            const current = latest.current;
            if(!current) return;
            dropCallouts(tabIndex);
            const ignored = { text: t(STATUS.ignored), error: false };
            if(current.state.tabs[tabIndex].isNew) {
                update((value) => ({ ...value, message: ignored }));
                showCurrent(tabIndex);
            }
            else update((value) => ({ ...value, message: ignored, state: undo(value.state, tabIndex) }));
        },

        // Deletes records of a tab: the ticked ones given, else its current record. They are taken out
        // of the page rather than the tab read again: its query may be one that reads every record of
        // a large table. As ZK's, a record that won't delete doesn't stop the rest; the last refusal is
        // shown with how many went.
        deleteRecord: (tabIndex: number, ids?: number[]) => {
            const current = latest.current;
            const saved = current?.state.tabs[tabIndex].saved;
            if(!current) return;
            const targets = ids ?? (saved ? [saved.id] : []);
            if(targets.length === 0) return;
            const { definition } = current.state;
            const tabSlug = definition.tabs[tabIndex].slug;
            update((value) => ({ ...value, busy: true, message: undefined }));
            runEnvRequest(async (authToken) => {
                const deleted: number[] = [];
                let failure: unknown;
                for(const id of targets) {
                    try {
                        await deleteTabRecord(authToken, definition.slug, tabSlug, id);
                        deleted.push(id);
                    } catch(error) {
                        failure = error;
                    }
                }
                return { deleted, failure };
            })
                .then(({ deleted, failure }) => {
                    const text = failure !== undefined
                        ? (ids ? `${t(STATUS.deleted)}: ${deleted.length} - ` : "") + idempiere.restError(failure).message
                        : ids ? `${t(STATUS.deleted)}: ${deleted.length}` : t(STATUS.deleted);
                    update((value) => ({ ...value, busy: false, message: { text, error: failure !== undefined } }));
                    if(deleted.length === 0) return;
                    const before = records(tabIndex);
                    const left = withoutRecords(before, deleted);
                    setTabRecords(tabIndex, () => ({ ...left, read: ++reads.current }));
                    // Ticked records may no longer be loaded: which places they left isn't known then.
                    const allLoaded = deleted.every((id) => before.page?.records.some((record) => record.id === id));
                    const noneLeft = left.page?.records.length === 0 && left.page.rowCount > 0;
                    if(allLoaded && !noneLeft) showCurrent(tabIndex);
                    else loadAt(tabIndex, Math.min(currentPlace(before), (left.page?.rowCount ?? 0) - 1));
                    refreshParents(tabIndex);
                })
                .catch(showError);
        },

        // Shows another tab in the main area: a detail tab of the shown one, or a tab above it.
        // A detail tab keeps the records it had in the detail pane.
        openTab: (tabIndex: number, mode?: ViewMode) => {
            const current = latest.current;
            if(!current || tabIndex === current.current) return;
            const goingUp = tabIndex < current.current;
            const detail = goingUp
                ? childTabIndexes(current.state.definition, tabIndex).filter((child) => child <= current.current).at(-1)
                : firstDetail(current.state, tabIndex);
            update((value) => ({ ...value, current: tabIndex, detail, view: mode ?? (opensAsForm(value.state.definition.tabs[tabIndex]) ? "form" : "grid") }));
            if(goingUp) return;
            if(!records(tabIndex).page) load(tabIndex, {});
            else if(currentPlace(records(tabIndex)) >= 0 && detail !== undefined) load(detail, {});
        },
    };
}

export default useWindow;

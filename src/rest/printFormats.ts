import {queryAllModels, queryModel, updateRecord, type ModelValues} from "./models";
import {lookupId} from "./raw";

// The print format a report view's report comes by when none is chosen, as `ReportEngine.get` picks it: the client's
// own first, then the default. The first run makes one where there is none.
export const getReportViewFormatId = async (authToken: string, reportViewId: number): Promise<number | undefined> =>
    (await queryModel(authToken, "ad_printformat", { select: ["Name"], filter: [`AD_ReportView_ID eq ${reportViewId}`],
        orderBy: ["AD_Client_ID desc", "IsDefault desc"], top: 1 })).records[0]?.id;

export interface PrintFormatItem {
    id: number;
    name: string;
    printed: boolean;
    seqNo: number;
    ordered: boolean;
    sortNo: number;
    descending: boolean;
}

export interface PrintFormat {
    name: string;
    // Of another client, such as System's: it can't be changed.
    locked: boolean;
    items: PrintFormatItem[];
}

export const getPrintFormat = async (authToken: string, id: number, clientId: number): Promise<PrintFormat> => {
    const [ formats, items ] = await Promise.all([
        queryModel(authToken, "ad_printformat", { select: ["Name", "AD_Client_ID"], filter: [`AD_PrintFormat_ID eq ${id}`] }),
        queryAllModels(authToken, "ad_printformatitem", { filter: [`AD_PrintFormat_ID eq ${id}`], orderBy: ["SeqNo", "AD_PrintFormatItem_ID"],
            select: ["Name", "PrintName", "IsPrinted", "SeqNo", "IsOrderBy", "SortNo", "IsDesc"] }),
    ]);
    const format = formats.records[0];
    if(!format) throw new Error("No access to the report's print format");
    return {
        name: String(format.values.Name ?? ""),
        locked: lookupId(format.values.AD_Client_ID) !== clientId,
        items: items.map(({ id: itemId, values }) => ({
            id: itemId,
            name: String(values.PrintName || values.Name || itemId),
            printed: values.IsPrinted === true,
            seqNo: Number(values.SeqNo ?? 0),
            ordered: values.IsOrderBy === true,
            sortNo: Number(values.SortNo ?? 0),
            descending: values.IsDesc === true,
        })),
    };
}

// What the user chose: the columns printed and those sorted by, each in order, and which sort from high to low.
export interface PrintFormatChoices {
    printed: number[];
    ordered: number[];
    descending: number[];
}

export const printFormatChoices = (items: PrintFormatItem[]): PrintFormatChoices => ({
    printed: items.filter((item) => item.printed).sort((a, b) => a.seqNo - b.seqNo).map(({ id }) => id),
    ordered: items.filter((item) => item.ordered).sort((a, b) => a.sortNo - b.sortNo).map(({ id }) => id),
    descending: items.filter((item) => item.descending).map(({ id }) => id),
});

// The items those choices change, numbered 10, 20… in their order.
export const printFormatChanges = (items: PrintFormatItem[], choices: PrintFormatChoices): { id: number; values: ModelValues }[] =>
    items.flatMap((item) => {
        const printed = choices.printed.includes(item.id);
        const ordered = choices.ordered.includes(item.id);
        const next = {
            IsPrinted: printed, SeqNo: printed ? (choices.printed.indexOf(item.id) + 1) * 10 : 0,
            IsOrderBy: ordered, SortNo: ordered ? (choices.ordered.indexOf(item.id) + 1) * 10 : 0,
            IsDesc: choices.descending.includes(item.id),
        };
        const now = { IsPrinted: item.printed, SeqNo: item.seqNo, IsOrderBy: item.ordered, SortNo: item.sortNo, IsDesc: item.descending };
        const changed = (Object.keys(next) as (keyof typeof next)[]).filter((column) => next[column] !== now[column]);
        return changed.length === 0 ? [] : [{ id: item.id, values: Object.fromEntries(changed.map((column) => [column, next[column]])) }];
    });

export const savePrintFormatChanges = async (authToken: string, changes: { id: number; values: ModelValues }[]): Promise<void> => {
    for(const { id, values } of changes) await updateRecord(authToken, "ad_printformatitem", id, values);
}

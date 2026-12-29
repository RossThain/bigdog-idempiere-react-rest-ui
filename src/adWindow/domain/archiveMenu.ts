import runEnvRequest from "../../env/runEnvRequest";
import {getRecordArchives, getTableReports, type ArchiveEntry} from "../../rest/archives";
import type {IToolbarMenuItem} from "../../components/toolbar/IToolbarMenu";
import {t} from "../../registry/translate";

// ZK's toolbar Archive (WArchive): the record's archived documents and reports and every report
// archived for its table, each with how many, or ZK's ArchivedNone. Choosing one shows them.
// ZK also counts, on a business partner, archives naming it; the REST endpoint lists only the
// record's own. Undefined with no saved record.
const archiveMenu = (tableId: number, tableName: string, recordId: number | undefined,
                     show: (title: string, archives: ArchiveEntry[]) => void) => {
    if(recordId === undefined) return undefined;
    return async (): Promise<IToolbarMenuItem[]> => {
        const [ own, all ] = await runEnvRequest((authToken) => Promise.all([
            getRecordArchives(authToken, tableName, recordId), getTableReports(authToken, tableId)]));
        const documents = own.filter((archive) => !archive.isReport);
        const reports = own.filter((archive) => archive.isReport);
        const items: IToolbarMenuItem[] = [];
        const add = (key: string, label: string, archives: ArchiveEntry[]) => {
            if(archives.length > 0) items.push({ key, label: `${label} (${archives.length})`, onClick: () => show(label, archives) });
        };
        add("documents", t("Documents"), documents);
        add("reports", t("Reports"), reports);
        add("all", t("All Reports"), all);
        return items.length > 0 ? items : [{ key: "none", label: t("No Archives for this Record") }];
    };
}

export default archiveMenu;

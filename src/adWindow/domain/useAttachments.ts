import {useCallback, useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import readBase64 from "../../windowKit/domain/readBase64";
import {addAttachmentEntry, deleteAttachmentEntry, getAttachmentEntry, getAttachments,
    type AttachmentEntry} from "../../rest/attachments";

const message = (error: unknown) => {
    const shown = idempiere.restError(error);
    return shown.message || shown.title;
}

// A record's attachment, as ZK's attachment window: its files, adding, opening and deleting them.
const useAttachments = (tableName: string, recordId: number) => {
    const [ entries, setEntries ] = useState<AttachmentEntry[]>();
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();

    const load = useCallback(() => runEnvRequest((authToken) => getAttachments(authToken, tableName, recordId))
        .then(setEntries), [tableName, recordId]);

    useEffect(() => {
        load().catch((e: unknown) => setError(message(e)));
    }, [load]);

    const work = (action: () => Promise<unknown>) => {
        setBusy(true);
        setError(undefined);
        action().then(load)
            .catch((e: unknown) => setError(message(e)))
            .finally(() => setBusy(false));
    }

    // A file with the name of one already attached replaces it, as ZK's Load does.
    const add = (files: File[]) => work(async () => {
        for(const file of files) {
            const base64 = await readBase64(file);
            await runEnvRequest((authToken) => addAttachmentEntry(authToken, tableName, recordId, file.name, base64, true));
        }
    });

    const remove = (entry: AttachmentEntry) =>
        work(() => runEnvRequest((authToken) => deleteAttachmentEntry(authToken, tableName, recordId, entry.name)));

    // Opens the file in a new browser tab; the browser shows it or saves it.
    const open = (entry: AttachmentEntry) => {
        setError(undefined);
        // Opened now, while the click still counts, or the browser blocks it as a popup.
        const shown = window.open("", "_blank");
        runEnvRequest((authToken) => getAttachmentEntry(authToken, tableName, recordId, entry))
            .then((blob) => {
                const url = URL.createObjectURL(blob);
                if(shown) shown.location.href = url;
                else window.location.assign(url);
                setTimeout(() => URL.revokeObjectURL(url), 60_000);
            })
            .catch((e: unknown) => {
                shown?.close();
                setError(message(e));
            });
    };

    return { entries, busy, error, add, remove, open };
}

export default useAttachments;

// A list reference's values, read once per reference while the app runs: they are dictionary
// data and change only with a migration.

import runEnvRequest from "../../env/runEnvRequest";
import {getListValues, type ListValue} from "../../rest/references";

const cache = new Map<number, Promise<ListValue[]>>();

// The next read asks the server again.
export const forgetListValues = (referenceId: number) => { cache.delete(referenceId); };

export const listValues = (referenceId: number): Promise<ListValue[]> => {
    let values = cache.get(referenceId);
    if(!values) {
        values = runEnvRequest((authToken) => getListValues(authToken, referenceId));
        // A failed read is tried again next time.
        values.catch(() => cache.delete(referenceId));
        cache.set(referenceId, values);
    }
    return values;
}

// Context a window sets from its records, not a column of them: a port of the order part of
// `GridTab.loadDependentInfo`, which ZK runs as a record is shown. For an order it is OrderType, the
// target document type's DocSubTypeSO, which the Order tab's display logic reads (Date Promised
// shows only for SO and PR, for example). The callout on C_DocTypeTarget_ID sets it the same way.

import runEnvRequest from "../../env/runEnvRequest";
import {queryModel} from "../../rest/models";
import type {RecordValue} from "../../rest/types";

const subTypes = new Map<number, Promise<string>>();

const docSubTypeSO = (docTypeId: number): Promise<string> => {
    let subType = subTypes.get(docTypeId);
    if(!subType) {
        subType = runEnvRequest((authToken) => queryModel(authToken, "c_doctype", {
            filter: [`C_DocType_ID eq ${docTypeId}`], select: ["DocSubTypeSO"], top: 1,
        })).then(({ records }) => {
            const value = records[0]?.values.DocSubTypeSO;
            return typeof value === "object" && value !== null ? String(value.id) : String(value ?? "");
        });
        subType.catch(() => subTypes.delete(docTypeId));
        subTypes.set(docTypeId, subType);
    }
    return subType;
}

// The target document type an order record points to, or undefined for another table.
export const orderDocType = (tableName: string, values: Record<string, RecordValue>): number | undefined => {
    if(tableName !== "C_Order") return undefined;
    const target = values.C_DocTypeTarget_ID;
    const id = typeof target === "object" && target !== null ? Number(target.id) : typeof target === "number" ? target : 0;
    return id > 0 ? id : undefined;
}

// The context to set for that document type.
export const orderTypeContext = async (docTypeId: number): Promise<{ OrderType: string }> =>
    ({ OrderType: await docSubTypeSO(docTypeId) });

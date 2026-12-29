// A link that opens a record, with ZK's parameters (`AEnv.getZoomUrlTableID`), so one works in either UI.

export interface PermalinkTarget {
    tableName?: string;
    tableId?: number;
    recordId: number;
}

const PARAMETERS = ["Action", "TableName", "AD_Table_ID", "Record_ID"];

export const permalink = (appUrl: string, tableName: string, recordId: number): string =>
    `${appUrl}?Action=Zoom&TableName=${encodeURIComponent(tableName)}&Record_ID=${recordId}`;

// The record an address's parameters name, if they are a link's.
export const permalinkTarget = (search: string): PermalinkTarget | undefined => {
    const params = new URLSearchParams(search);
    if(params.get("Action")?.toLowerCase() !== "zoom") return undefined;
    const recordId = Number(params.get("Record_ID") ?? NaN);
    const tableId = Number(params.get("AD_Table_ID") ?? 0) || undefined;
    const tableName = params.get("TableName") ?? undefined;
    if(!Number.isInteger(recordId) || (!tableId && !tableName)) return undefined;
    return { tableId, tableName, recordId };
}

// The address's parameters without a link's.
export const withoutPermalink = (search: string): string => {
    const params = new URLSearchParams(search);
    for(const name of PARAMETERS) params.delete(name);
    const rest = params.toString();
    return rest ? "?" + rest : "";
}

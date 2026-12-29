import type {RecordValue} from "../../rest/types";

// ZK's Requests window (WRequest's WINDOW_REQUESTS_ALL), a dictionary id the same in every system.
export const REQUESTS_WINDOW_ID = 232;

// The column of R_Request that also points at a record of these tables, as MRequest.getRequestCount
// and newRequest read it.
const LINK_COLUMNS: Record<string, string[]> = {
    AD_User: ["AD_User_ID", "SalesRep_ID"],
    C_BPartner: ["C_BPartner_ID"],
    C_Order: ["C_Order_ID"],
    C_Invoice: ["C_Invoice_ID"],
    C_Payment: ["C_Payment_ID"],
    M_Product: ["M_Product_ID"],
    C_Project: ["C_Project_ID"],
    C_Campaign: ["C_Campaign_ID"],
    A_Asset: ["A_Asset_ID"],
};

// The requests about a record, as an OData $filter, as MRequest.getRequestCount's where clause: those
// made for it, and those pointing at it by its own column (a business partner's, an order's...).
export const requestFilter = (tableId: number, tableName: string, recordId: number): string =>
    [`(AD_Table_ID eq ${tableId} and Record_ID eq ${recordId})`,
        ...(LINK_COLUMNS[tableName] ?? []).map((column) => `${column} eq ${recordId}`)].join(" or ");

// The columns a new request about a record starts with besides its defaults, as MRequest.newRequest
// sets them: the table and record, the record's business partner, and the record itself in its
// own column where R_Request has one.
const NEW_COLUMN: Record<string, string> = {
    C_BPartner: "C_BPartner_ID", AD_User: "AD_User_ID", C_Project: "C_Project_ID", A_Asset: "A_Asset_ID",
    C_Order: "C_Order_ID", C_Invoice: "C_Invoice_ID", M_Product: "M_Product_ID", C_Payment: "C_Payment_ID",
    M_InOut: "M_InOut_ID", M_RMA: "M_RMA_ID", C_Campaign: "C_Campaign_ID", R_Request: "R_RequestRelated_ID",
};

export const newRequestValues = (tableId: number, tableName: string, recordId: number, recordName: string,
                                 values: Record<string, RecordValue>): Record<string, RecordValue> => {
    const request: Record<string, RecordValue> = {
        AD_Table_ID: { id: tableId, identifier: tableName },
        Record_ID: recordId,
    };
    const partner = values.C_BPartner_ID;
    if(partner !== undefined && partner !== null) request.C_BPartner_ID = partner;
    const own = NEW_COLUMN[tableName];
    if(own) request[own] = { id: recordId, identifier: recordName };
    // An order line's request is about its order.
    if(tableName === "C_OrderLine" && values.C_Order_ID) request.C_Order_ID = values.C_Order_ID;
    return request;
}

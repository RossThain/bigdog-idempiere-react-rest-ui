// Which document actions a record's status allows: a port of `DocumentEngine.getValidActions`
// for the tables it names, as ZK's document action dialog (WDocActionPanel) offers them. Plain
// TypeScript.
//
// Left to the server, which refuses an action it doesn't allow: whether the period is open and
// whether the document type can be reactivated (both offered here), and a document's own
// `DocOptions` changes.

export interface DocStatusInfo {
    tableName: string;
    docStatus: string;
    // Processing: the document is locked while being processed.
    processing: boolean;
    // OrderType (C_DocType.DocSubTypeSO) and IsSOTrx, for orders.
    orderType?: string;
    isSOTrx?: boolean;
}

export interface ValidDocActions {
    options: string[];
    // The action chosen first, when the rules set one (a prepay order prepares).
    defaultAction?: string;
}

// Completed documents that can be reactivated as well as reversed, and those that can only be
// reversed.
const REACTIVATABLE = new Set(["C_Payment", "GL_Journal", "GL_JournalBatch"]);
const REVERSIBLE = new Set(["M_InOut", "C_AllocationHdr"]);

export const validDocActions = ({ tableName, docStatus, processing, orderType, isSOTrx }: DocStatusInfo): ValidDocActions => {
    const options: string[] = [];
    let defaultAction: string | undefined;
    if(processing) options.push("XL");
    switch(docStatus) {
        case "NA": options.push("PR", "VO"); break;
        case "DR":
        case "IP":
        case "IN": options.push("CO", "PR", "VO"); break;
        case "AP": options.push("CO", "VO"); break;
        case "CO": options.push("CL"); break;
        case "WP":
        case "WC": options.push("VO", "PR"); break;
    }
    const open = docStatus === "DR" || docStatus === "IP" || docStatus === "IN";
    if(tableName === "C_Order") {
        if(open && isSOTrx && (orderType === "OB" || orderType === "ON")) defaultAction = "PR";
        else if(docStatus === "CO") options.push("VO", "RE");
        else if(docStatus === "WP") options.push("RE", "CL");
    } else if(docStatus === "CO") {
        if(tableName === "C_Invoice") options.push("RE", "RC", "RA");
        else if(REACTIVATABLE.has(tableName)) options.push("RC", "RE", "RA");
        else if(REVERSIBLE.has(tableName)) options.push("RC", "RA");
        else if(tableName === "C_Cash" || tableName === "C_BankStatement" || tableName === "M_Movement"
            || tableName === "M_Inventory") options.push("VO");
    }
    return { options: [...new Set(options)], defaultAction };
}

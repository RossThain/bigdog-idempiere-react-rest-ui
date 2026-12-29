import type {RecordValue, TabDefinition} from "../../rest/types";
import type {RecordValues} from "../../windowKit/domain/fieldValue";

// Columns ZK never copies, whatever their IsAllowCopy (GridField.isAllowCopy, IDEMPIERE-67).
const NEVER_COPIED = new Set([
    "C_CashLine_ID", "C_Location_ID", "C_Payment_ID", "DocAction", "DocStatus", "DocumentNo",
    "EntityType", "GrandTotal", "IsAllocated", "IsApproved", "IsDelivered", "IsGenerated",
    "IsInvoiced", "IsPaid", "IsReconciled", "IsSelfService", "Line", "Posted", "Processed",
    "ProcessedOn", "TotalCr", "TotalDr", "TotalLines",
]);

// MColumn.isStandardColumn, less AD_Org_ID, which is copied.
const STANDARD = new Set(["AD_Client_ID", "IsActive", "Processing", "Created", "CreatedBy", "Updated", "UpdatedBy"]);

// The values Copy Record takes from a record into the new one, as ZK's GridTable.dataNew(copy):
// every field but the key, the UUID, virtual columns, the standard columns, C_DocType_ID when the
// tab has a target document type, and those that may not be copied. The rest keep their defaults.
export const copiedValues = (tab: TabDefinition, from: RecordValues): RecordValues => {
    const hasTargetType = tab.fields.some((field) => field.columnName === "C_DocTypeTarget_ID");
    const copied: Record<string, RecordValue> = {};
    for(const field of tab.fields) {
        const name = field.columnName;
        if(field.key || field.virtual || field.allowCopy === false || NEVER_COPIED.has(name)
            || name.startsWith("Ref_") || STANDARD.has(name) || name === tab.tableName + "_UU"
            || (hasTargetType && name === "C_DocType_ID")) continue;
        if(name in from) copied[name] = from[name] ?? null;
    }
    return copied;
}

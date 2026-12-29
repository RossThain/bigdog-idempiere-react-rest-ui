// What the Material Transactions form asks for, and what a transaction zooms to. Plain TypeScript.

import type {FieldDefinition, InfoColumn, RecordValue, TabDefinition} from "../../rest/types";
import type {RecordValues} from "../../windowKit/domain/fieldValue";

// The criteria's own names: two of them are for the one column, MovementDate.
export const DATE_FROM = "DateFrom";
export const DATE_TO = "DateTo";

// The form's criteria, in ZK's order, made from the tab's fields so that they have its lookups.
export const transactionCriteria = (tab: TabDefinition): InfoColumn[] => {
    const criterion = (columnName: string, change: Partial<FieldDefinition> = {}): InfoColumn[] => {
        const field = tab.fields.find((candidate) => candidate.columnName === columnName);
        return field ? [{ ...field, mandatory: false, readOnly: false, queryOperator: "=", ...change }] : [];
    };
    return [
        ...criterion("AD_Org_ID"),
        ...criterion("MovementType"),
        ...criterion("MovementDate", { columnName: DATE_FROM, name: "Date from" }),
        ...criterion("M_Locator_ID"),
        ...criterion("M_Product_ID"),
        // Its own id: a key tells the two dates apart.
        ...criterion("MovementDate", { id: -1, columnName: DATE_TO, name: "Date to" }),
    ];
}

const idOf = (value: RecordValue | undefined) => typeof value === "object" && value !== null ? value.id : value;

const quoted = (value: unknown) => `'${String(value).replaceAll("'", "''")}'`;

// The criteria filled in, as a `$filter`; undefined with none, which finds every transaction.
export const transactionFilter = (values: RecordValues): string | undefined => {
    const terms = ["AD_Org_ID", "M_Locator_ID", "M_Product_ID"].flatMap((column) => {
        const id = idOf(values[column]);
        return id === null || id === undefined || id === "" ? [] : [`${column} eq ${Number(id)}`];
    });
    const movementType = idOf(values.MovementType);
    if(movementType) terms.push(`MovementType eq ${quoted(movementType)}`);
    if(values[DATE_FROM]) terms.push(`MovementDate ge ${quoted(values[DATE_FROM])}`);
    if(values[DATE_TO]) terms.push(`MovementDate le ${quoted(values[DATE_TO])}`);
    return terms.length > 0 ? terms.join(" and ") : undefined;
}

// The document line a transaction came from, the first it has in ZK's order (`TrxMaterial.zoom`).
const SOURCES = ["M_InOutLine_ID", "M_InventoryLine_ID", "M_MovementLine_ID", "M_ProductionLine_ID", "C_ProjectIssue_ID"];

export const transactionSource = (tab: TabDefinition, values: RecordValues): FieldDefinition | undefined => {
    const column = SOURCES.find((name) => Number(idOf(values[name]) ?? 0) > 0);
    return tab.fields.find((field) => field.columnName === column);
}

// Whether the movement is a customer's ("C-", "C+"), whose shipment opens in the sales window.
export const isSalesMovement = (values: RecordValues): boolean => String(idOf(values.MovementType) ?? "").startsWith("C");

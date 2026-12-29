import {ACTIVE_OR_NOT, queryAllModels, queryModel} from "./models";
import {lookupId} from "./raw";
import {DISPLAY_TYPE, type FieldDefinition, type ModelRecord, type RecordValue} from "./types";

// What ZK's CSV export names a lookup's record by (`GridTabCSVExporter.resolveColumnName`): the table
// it points to, and that table's Value, else its Name, else its DocumentNo.
export interface ExportReference {
    tableName: string;
    column: string;
}

// Views a reference may list from, standing for their table (`MColumn.getReferenceTableName`).
const VIEW_TABLES: Record<string, string> = { AD_AllClients_V: "AD_Client", AD_AllUsers_V: "AD_User", AD_AllRoles_V: "AD_Role" };

const TABLE_TYPES: Set<number> = new Set([DISPLAY_TYPE.table, DISPLAY_TYPE.tableDir, DISPLAY_TYPE.search]);

const viaReference = (field: FieldDefinition) => field.referenceValueId !== undefined && field.displayType !== DISPLAY_TYPE.tableDir;

// The column naming a table's records; undefined when the value itself is what is written.
export const exportColumn = (fieldColumn: string, tableName: string, has: (column: string) => boolean): string | undefined => {
    if(tableName === "AD_EntityType") return fieldColumn === "AD_EntityType_ID" ? "EntityType" : undefined;
    if(tableName === "AD_Language" || tableName === "AD_Ref_List") return undefined;
    if(tableName === "AD_Element") return "ColumnName";
    if(tableName !== "AD_Org" && tableName !== "AD_User" && has("Value")) return "Value";
    return ["Name", "DocumentNo"].find(has);
}

const list = (values: Iterable<string | number>) => [...new Set(values)].map((value) => typeof value === "string" ? `'${value}'` : value).join(",");

// The fields' references, by field id. A field without one is written as its own value; so are lookups
// by UUID.
export const getExportReferences = async (authToken: string, fields: FieldDefinition[]): Promise<Map<number, ExportReference>> => {
    const references = new Map<number, ExportReference>();
    for(const field of fields) {
        if(field.displayType === DISPLAY_TYPE.account) references.set(field.id, { tableName: "C_ValidCombination", column: "Combination" });
    }
    const lookups = fields.filter((field) => TABLE_TYPES.has(field.displayType));
    if(lookups.length === 0) return references;

    const referenceIds = lookups.filter(viaReference).map((field) => field.referenceValueId!);
    const refTables = referenceIds.length === 0 ? [] : (await queryModel(authToken, "ad_ref_table", {
        filter: [`AD_Reference_ID in (${list(referenceIds)})`], select: ["AD_Reference_ID", "AD_Table_ID"], top: referenceIds.length,
    })).records;
    const tableIdOf = new Map(refTables.map(({ values }) => [lookupId(values.AD_Reference_ID), lookupId(values.AD_Table_ID)]));
    const directNames = lookups.filter((field) => !viaReference(field)).map((field) => field.columnName.replace(/_ID$/, ""));

    const tables: ModelRecord[] = [];
    const readTables = async (filter: string) =>
        tables.push(...await queryAllModels(authToken, "ad_table", { filter: [filter], select: ["TableName"], orderBy: ["AD_Table_ID"] }));
    const refTableIds = [...tableIdOf.values()].filter((id) => id !== undefined);
    if(refTableIds.length > 0) await readTables(`AD_Table_ID in (${list(refTableIds)})`);
    const nameById = new Map(tables.map((table) => [table.id, String(table.values.TableName)]));
    const tableNameOf = (field: FieldDefinition): string | undefined => {
        const name = viaReference(field) ? nameById.get(tableIdOf.get(field.referenceValueId) ?? 0) : field.columnName.replace(/_ID$/, "");
        return name && (VIEW_TABLES[name] ?? name);
    };
    await readTables(`TableName in (${list([...directNames, ...Object.values(VIEW_TABLES)])})`);

    const columns = await queryAllModels(authToken, "ad_column", {
        filter: [`AD_Table_ID in (${list(tables.map((table) => table.id))}) and ColumnName in ('Value','Name','DocumentNo')`],
        select: ["AD_Table_ID", "ColumnName"], orderBy: ["AD_Column_ID"],
    });
    const nameOf = new Map(tables.map((table) => [table.id, String(table.values.TableName)]));
    const known = new Set(columns.map(({ values }) => `${nameOf.get(lookupId(values.AD_Table_ID) ?? 0)}.${values.ColumnName}`));
    for(const field of lookups) {
        const tableName = tableNameOf(field);
        const column = tableName && exportColumn(field.columnName, tableName, (name) => known.has(`${tableName}.${name}`));
        if(tableName && column) references.set(field.id, { tableName, column });
    }
    return references;
}

// Few enough ids for a request's address.
const CHUNK = 200;

// Those columns of a table's records, active or not, by record id.
export const getRecordsById = async (authToken: string, tableName: string, columns: string[],
                                     ids: Iterable<number>): Promise<Map<number, Record<string, RecordValue>>> => {
    const wanted = [...new Set(ids)];
    const found = new Map<number, Record<string, RecordValue>>();
    for(let start = 0; start < wanted.length; start += CHUNK) {
        const chunk = wanted.slice(start, start + CHUNK);
        const { records } = await queryModel(authToken, tableName.toLowerCase(), {
            filter: [`${tableName}_ID in (${chunk.join(",")}) and ${ACTIVE_OR_NOT}`], select: columns, top: chunk.length,
        });
        for(const record of records) found.set(record.id, record.values);
    }
    return found;
}

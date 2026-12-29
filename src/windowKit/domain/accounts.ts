// An account combination's parts, and the filters that find it, as ZK's WAccountDialog. Plain TypeScript.

import type {AccountSchema} from "../../rest/accounts";
import type {RecordValues} from "./fieldValue";

// The combination's column for each type of element (C_AcctSchema_Element.ElementType).
const ELEMENT_COLUMNS: Record<string, string> = {
    OO: "AD_Org_ID", AC: "Account_ID", SA: "C_SubAcct_ID", PR: "M_Product_ID", BP: "C_BPartner_ID", MC: "C_Campaign_ID",
    LF: "C_LocFrom_ID", LT: "C_LocTo_ID", PJ: "C_Project_ID", SR: "C_SalesRegion_ID", OT: "AD_OrgTrx_ID", AY: "C_Activity_ID",
    U1: "User1_ID", U2: "User2_ID",
};

export interface AccountElement {
    columnName: string;
    name: string;
    mandatory: boolean;
}

// The elements the dialog asks for. The organization and account always have to be given.
export const accountElements = (schema: AccountSchema): AccountElement[] =>
    schema.elements.filter((element) => element.type in ELEMENT_COLUMNS).map((element) => {
        const columnName = ELEMENT_COLUMNS[element.type];
        return { columnName, name: element.name, mandatory: element.mandatory || columnName === "AD_Org_ID" || columnName === "Account_ID" };
    });

const idOf = (values: RecordValues, column: string): number | null => {
    const value = values[column];
    return typeof value === "object" && value !== null ? Number(value.id) : null;
}

export const elementIds = (elements: AccountElement[], values: RecordValues): Record<string, number | null> =>
    Object.fromEntries(elements.map(({ columnName }) => [columnName, idOf(values, columnName)]));

export const missingElements = (elements: AccountElement[], values: RecordValues): AccountElement[] =>
    elements.filter(({ columnName, mandatory }) => mandatory && idOf(values, columnName) === null);

const startsWith = (column: string, text: string) =>
    `startswith(tolower(${column}),'${text.trim().replace(/%$/, "").toLowerCase().replaceAll("'", "_")}')`;

const textOf = (values: RecordValues, column: string) => String(values[column] ?? "").trim();

// What Refresh finds: the combinations with every part that is filled in.
export const combinationFilter = (schemaId: number, elements: AccountElement[], values: RecordValues): string => [
    `C_AcctSchema_ID eq ${schemaId}`,
    ...["Alias", "Combination"].filter((column) => textOf(values, column) !== "").map((column) => startsWith(column, textOf(values, column))),
    ...Object.entries(elementIds(elements, values)).filter(([, id]) => id !== null).map(([column, id]) => `${column} eq ${id}`),
].join(" and ");

// What text typed in the field finds: by alias or combination.
export const typedFilter = (schemaId: number, text: string): string =>
    `C_AcctSchema_ID eq ${schemaId} and (${startsWith("Alias", text)} or ${startsWith("Combination", text)})`;

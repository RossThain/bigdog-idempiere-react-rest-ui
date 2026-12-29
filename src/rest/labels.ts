import {createRecord, deleteRecord, queryAllModels} from "./models";
import type {RecordValue} from "./types";

// Labels (AD_Label) and the ones on a record (AD_LabelAssignment), as ZK's toolbar Label shows them.
export interface LabelAssignment {
    id: number;
    labelId: number;
    name: string;
}

// A label offered for a search: one that exists with how often it is used, or, with no id, a new
// one to create; ZK disallows a label whose category is only for other tables.
export interface LabelChoice {
    labelId?: number;
    // Its organization, which ZK gives the assignment too.
    orgId: number;
    name: string;
    used: number;
    allowed: boolean;
}

const idOf = (value: RecordValue | undefined): number =>
    typeof value === "object" && value !== null && typeof value.id === "number" ? value.id : 0;

const quoted = (text: string) => `'${text.replace(/'/g, "''")}'`;

// ZK finds a record's labels by its UUID.
export const getLabelAssignments = async (authToken: string, tableId: number, recordUu: string): Promise<LabelAssignment[]> =>
    (await queryAllModels(authToken, "ad_labelassignment", {
        select: ["AD_Label_ID"],
        filter: [`AD_Table_ID eq ${tableId} and Record_UU eq ${quoted(recordUu)}`],
        orderBy: ["Created"],
    })).map((assignment) => {
        const label = assignment.values.AD_Label_ID;
        return { id: assignment.id, labelId: idOf(label),
            name: typeof label === "object" && label !== null ? String(label.identifier ?? "") : "" };
    });

// ZK's LabelsSearchController: the client's labels whose name holds the text, most used first, and
// a new one named the text unless one is named it exactly.
export const searchLabels = async (authToken: string, tableId: number, text: string): Promise<LabelChoice[]> => {
    const labels = await queryAllModels(authToken, "ad_label", {
        select: ["Name", "AD_LabelCategory_ID", "AD_Org_ID"],
        filter: [`contains(tolower(Name),${quoted(text.toLowerCase())})`],
        orderBy: ["Name"],
    });
    const ids = labels.map((label) => label.id);
    const used = new Map<number, number>();
    if(ids.length > 0) {
        (await queryAllModels(authToken, "ad_labelassignment", {
            select: ["AD_Label_ID"], filter: [`AD_Label_ID in (${ids.join(",")})`], orderBy: ["AD_LabelAssignment_ID"],
        })).forEach((assignment) => {
            const labelId = idOf(assignment.values.AD_Label_ID);
            used.set(labelId, (used.get(labelId) ?? 0) + 1);
        });
    }
    // Categories only for some tables, and whether this table is one of them.
    const categoryIds = [...new Set(labels.map((label) => idOf(label.values.AD_LabelCategory_ID)).filter((id) => id > 0))];
    const barred = new Set<number>();
    if(categoryIds.length > 0) {
        const limited = (await queryAllModels(authToken, "ad_labelcategory", {
            select: ["Name"], filter: [`AD_LabelCategory_ID in (${categoryIds.join(",")}) and IsCanBeUsedInAllTables eq false`],
            orderBy: ["AD_LabelCategory_ID"],
        })).map((category) => category.id);
        if(limited.length > 0) {
            const forTable = new Set((await queryAllModels(authToken, "ad_labelcategorytable", {
                select: ["AD_LabelCategory_ID"], filter: [`AD_LabelCategory_ID in (${limited.join(",")}) and AD_Table_ID eq ${tableId}`],
                orderBy: ["AD_LabelCategory_ID"],
            })).map((row) => idOf(row.values.AD_LabelCategory_ID)));
            limited.filter((id) => !forTable.has(id)).forEach((id) => barred.add(id));
        }
    }
    const choices: LabelChoice[] = labels.map((label) => ({
        labelId: label.id, orgId: idOf(label.values.AD_Org_ID), name: String(label.values.Name ?? ""), used: used.get(label.id) ?? 0,
        allowed: !barred.has(idOf(label.values.AD_LabelCategory_ID)),
    })).sort((a, b) => b.used - a.used);
    if(!choices.some((choice) => choice.name.toUpperCase() === text.toUpperCase()))
        choices.push({ orgId: 0, name: text, used: 0, allowed: true });
    return choices;
}

// ZK's LabelsSearchController.onSelect: puts the label on the record, creating it first (for all
// organizations) when it is new; nothing when the record has it already.
export const assignLabel = async (authToken: string, tableId: number, recordId: number, recordUu: string,
                                  choice: LabelChoice, assigned: LabelAssignment[]): Promise<void> => {
    let labelId = choice.labelId;
    let orgId = choice.orgId;
    if(labelId === undefined) {
        const existing = (await queryAllModels(authToken, "ad_label", {
            select: ["AD_Org_ID"], filter: [`Name eq ${quoted(choice.name)}`], orderBy: ["AD_Label_ID"],
        }))[0];
        labelId = existing?.id ?? await createRecord(authToken, "ad_label", { AD_Org_ID: 0, Name: choice.name });
        orgId = existing ? idOf(existing.values.AD_Org_ID) : 0;
    }
    if(assigned.some((assignment) => assignment.labelId === labelId)) return;
    await createRecord(authToken, "ad_labelassignment", {
        AD_Org_ID: orgId, AD_Label_ID: labelId, AD_Table_ID: tableId, Record_ID: recordId, Record_UU: recordUu,
    });
}

export const removeLabel = async (authToken: string, assignmentId: number): Promise<void> =>
    deleteRecord(authToken, "ad_labelassignment", assignmentId);

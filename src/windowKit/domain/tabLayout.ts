// Which fields a tab shows and where: the grid's columns (`GridView`) and the form's layout
// (`ADTabpanel.initComponents`, with labels beside the values). Plain TypeScript.
//
// These use the fields' static settings only. Display logic, which depends on the record, hides a
// field in its place (as ZK does): see fieldState.ts.

import {DISPLAY_TYPE, type FieldDefinition, type TabDefinition} from "../../rest/types";

// The grid's columns: fields shown in the grid, by grid sequence, keeping the tab's order between
// equal ones.
export const gridFields = (tab: TabDefinition): FieldDefinition[] =>
    tab.fields
        .filter((field) => field.displayedGrid && !isToolbarOnlyButton(field))
        .map((field, index) => ({ field, index }))
        .sort((a, b) => a.field.seqNoGrid - b.field.seqNoGrid || a.index - b.index)
        .map(({ field }) => field);

// One cell of the form's grid: a field's label or value, or a heading. Columns count from 1.
export interface FormCell {
    kind: "label" | "value" | "heading";
    field: FieldDefinition;
    column: number;
    span: number;
}

export interface FormRow {
    cells: FormCell[];
}

// A run of rows under one field group, or under none.
export interface FormSection {
    group?: {
        name: string;
        // "C" collapsible, "L" a label line, "T" a tab of its own (shown as collapsible here).
        type: string;
        collapsed: boolean;
    };
    rows: FormRow[];
}

export interface FormLayout {
    // Columns for labels and values. The grid has one more, a narrow margin on the right.
    columns: number;
    sections: FormSection[];
}

const DEFAULT_COLUMNS = 6;

// Field groups of type "do nothing" don't start a section.
const DO_NOTHING = "D";

export const formLayout = (tab: TabDefinition): FormLayout => {
    const formFields = tab.fields.filter((field) => field.displayed && !isToolbarOnlyButton(field));
    const columns = numberOfColumns(formFields) || DEFAULT_COLUMNS;

    const sections: FormSection[] = [{ rows: [] }];
    let row: FormCell[] = [];
    // The last grid column used in the current row.
    let used = 0;
    let currentGroup: string | undefined;

    const endRow = () => {
        if(row.length > 0) sections[sections.length - 1].rows.push({ cells: row });
        row = [];
        used = 0;
    };

    for(const field of formFields) {
        if(field.fieldGroup && field.fieldGroup !== currentGroup && field.fieldGroupType !== DO_NOTHING) {
            currentGroup = field.fieldGroup;
            endRow();
            sections.push({
                group: { name: field.fieldGroup, type: field.fieldGroupType ?? "C", collapsed: field.collapsedByDefault },
                rows: [],
            });
        }

        const label = hasLabel(field);
        const x = Math.max(field.xPosition, 1);
        let span = Math.max(field.columnSpan, 1);
        if(x <= used) endRow();

        // Spacers before the field leave the columns up to its position empty.
        let column = used + Math.max(x - 1 - used, 0) + 1;
        const remaining = columns - used;
        if(span > remaining) span = remaining - 1 > 0 ? remaining - 1 : 1;

        if(field.heading) {
            // ZK puts a spacer, then the heading.
            row.push({ kind: "heading", field, column: column + 1, span: 1 });
            used = x;
            continue;
        }
        if(label) {
            row.push({ kind: "label", field, column, span: 1 });
            column++;
        }
        row.push({ kind: "value", field, column, span });
        used = x + span - 1 + (label ? 1 : 0);
    }
    endRow();

    return { columns, sections: sections.filter((section) => section.rows.length > 0) };
}

// Buttons, check boxes and fields marked field-only show their own text, so have no label.
export const hasLabel = (field: FieldDefinition): boolean =>
    !(field.displayType === DISPLAY_TYPE.button || field.displayType === DISPLAY_TYPE.yesNo || field.fieldOnly);

export const isToolbarOnlyButton = (field: FieldDefinition): boolean =>
    field.displayType === DISPLAY_TYPE.button && field.toolbarButton === "Y";

// `GridTab.getNumColumns`: the furthest any field reaches.
const numberOfColumns = (fields: FieldDefinition[]): number => {
    let max = 0;
    for(const field of fields) {
        let column = field.xPosition + field.columnSpan;
        if(!hasLabel(field)) column--;
        if(column > max) max = column;
    }
    return max;
}

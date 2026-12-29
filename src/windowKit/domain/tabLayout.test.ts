import {describe, expect, it} from "vitest";
import {businessPartner, salesOrder} from "../../../fixtures/windows";
import type {FieldDefinition, TabDefinition} from "../../rest/types";
import {formLayout, gridFields, hasLabel} from "./tabLayout";

const cells = (tab: TabDefinition, columnName: string) =>
    formLayout(tab).sections.flatMap((section) => section.rows)
        .find((row) => row.cells.some((cell) => cell.field.columnName === columnName))!.cells
        .map((cell) => `${cell.kind}:${cell.field.columnName}@${cell.column}+${cell.span}`);

const field = (values: Partial<FieldDefinition>): FieldDefinition => ({
    id: 1, columnId: 1, columnName: "Name", name: "Name", displayType: 10, seqNo: 10, seqNoGrid: 0, displayed: true,
    displayedGrid: true, sameLine: false, xPosition: 1, columnSpan: 2, numLines: 1, collapsedByDefault: false,
    advanced: false, readOnly: false, updateable: true, alwaysUpdateable: false, mandatory: false, key: false,
    parent: false, identifier: false, encrypted: false, virtual: false, displayLogic: "", readOnlyLogic: "",
    mandatoryLogic: "", alwaysUpdatableLogic: "", defaultValue: "", callout: "", fieldLength: 60, heading: false,
    fieldOnly: false, toolbarButton: "N", selectionColumn: false, seqNoSelection: 0, ...values,
});

const tab = (fields: FieldDefinition[]) => ({ ...businessPartner().tabs[0], fields });

describe("gridFields", () => {
    it("takes the fields shown in the grid, by grid sequence", () => {
        const fields = gridFields(salesOrder().tabs[1]);
        expect(fields.every((candidate) => candidate.displayedGrid)).toBe(true);
        const seqNos = fields.map((candidate) => candidate.seqNoGrid);
        expect(seqNos).toEqual([...seqNos].sort((a, b) => a - b));
    });

    it("leaves out buttons shown only on the toolbar", () => {
        const fields = gridFields(tab([
            field({ columnName: "A", seqNoGrid: 20 }),
            field({ columnName: "B", seqNoGrid: 10 }),
            field({ columnName: "C", displayType: 28, toolbarButton: "Y" }),
            field({ columnName: "D", displayedGrid: false }),
        ]));
        expect(fields.map((candidate) => candidate.columnName)).toEqual(["B", "A"]);
    });
});

describe("formLayout", () => {
    it("places a label before its value, from the field's position", () => {
        const header = businessPartner().tabs[0];
        expect(formLayout(header).columns).toBe(9);
        expect(cells(header, "Value")).toEqual([
            "label:Value@2+1", "value:Value@3+3", "label:Logo_ID@7+1", "value:Logo_ID@8+2",
        ]);
    });

    it("gives check boxes and buttons no label", () => {
        expect(cells(businessPartner().tabs[0], "IsCustomer")).toEqual([
            "label:C_BP_Group_ID@2+1", "value:C_BP_Group_ID@3+3", "value:IsCustomer@8+1", "value:IsVendor@9+1",
        ]);
        expect(hasLabel(field({ displayType: 20 }))).toBe(false);
        expect(hasLabel(field({ fieldOnly: true }))).toBe(false);
    });

    it("starts a section at each field group, collapsed as the group says", () => {
        const sections = formLayout(businessPartner().tabs[0]).sections;
        expect(sections[0].group).toBeUndefined();
        expect(sections.map((section) => section.group?.name).slice(1, 4))
            .toEqual(["Customer Information", "Credit Status", "Delivery Information"]);
        expect(sections.find((section) => section.group?.name === "Document Preferences")?.group)
            .toEqual({ name: "Document Preferences", type: "C", collapsed: true });
    });

    it("starts a new row when a field is at or before the last column used", () => {
        const layout = formLayout(tab([
            field({ columnName: "A", xPosition: 1, columnSpan: 2 }),
            field({ columnName: "B", xPosition: 4, columnSpan: 2 }),
            field({ columnName: "C", xPosition: 4, columnSpan: 2 }),
        ]));
        expect(layout.columns).toBe(6);
        expect(layout.sections[0].rows.map((row) => row.cells.map((cell) => cell.field.columnName + cell.column)))
            .toEqual([["A1", "A2", "B4", "B5"], ["C4", "C5"]]);
    });

    it("leaves out fields not shown and toolbar-only buttons", () => {
        const layout = formLayout(tab([
            field({ columnName: "A" }),
            field({ columnName: "B", displayed: false }),
            field({ columnName: "C", displayType: 28, toolbarButton: "Y" }),
        ]));
        expect(layout.sections.flatMap((section) => section.rows).flatMap((row) => row.cells)
            .map((cell) => cell.field.columnName)).toEqual(["A", "A"]);
    });
});

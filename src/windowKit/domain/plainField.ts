import type {FieldDefinition} from "../../rest/types";

// A shown, editable field that no dictionary record defines, for the kit's editors and grids.
const plainField = (id: number, columnName: string, name: string, displayType: number): FieldDefinition => ({
    id, columnId: 0, columnName, name, displayType, seqNo: 0, seqNoGrid: 0, displayed: true, displayedGrid: true, sameLine: false,
    xPosition: 0, columnSpan: 0, numLines: 0, collapsedByDefault: false, advanced: false, readOnly: false, updateable: true,
    alwaysUpdateable: false, mandatory: false, key: false, parent: false, identifier: false, encrypted: false, virtual: false,
    displayLogic: "", readOnlyLogic: "", mandatoryLogic: "", alwaysUpdatableLogic: "", defaultValue: "", callout: "",
    fieldLength: 0, heading: false, fieldOnly: false, toolbarButton: "N", selectionColumn: false, seqNoSelection: 0,
});

export default plainField;

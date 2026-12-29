import {describe, expect, it} from "vitest";
import {salesOrder} from "../../../fixtures/windows";
import {csvFields} from "../../adWindow/domain/csvExport";
import type {FieldDefinition} from "../../rest/types";
import {gridColumnWidth} from "./gridColumnWidth";
import {customizedQuickForm, customizedTab, moveAcross, moveWithin, parseCustom, withoutEmptyColumns} from "./gridLayout";
import {gridFields} from "./tabLayout";

const tab = salesOrder().tabs[0];
const [ first, second, third ] = gridFields(tab);
const names = (fields: FieldDefinition[]) => fields.map((field) => field.columnName);

describe("parseCustom", () => {
    it("reads the field ids with their widths", () => {
        expect(parseCustom("9457, 9456,9455;493px,,103px")).toEqual({ fieldIds: [9457, 9456, 9455], widths: { 9457: 493, 9455: 103 } });
        expect(parseCustom("9457,9456")).toEqual({ fieldIds: [9457, 9456] });
        expect(parseCustom("")).toEqual({ fieldIds: [] });
    });
});

describe("customizedTab", () => {
    it("shows the chosen columns in their order and widths", () => {
        const fields = gridFields(customizedTab(tab, { fieldIds: [third.id, first.id], widths: { [third.id]: 444 } }, { [first.id]: 55 }));
        expect(names(fields)).toEqual([third.columnName, first.columnName]);
        expect(fields.map(gridColumnWidth)).toEqual([444, 55]);
    });
    it("shows a column the dictionary keeps out of the grid", () => {
        const hidden = { ...tab, fields: tab.fields.map((field) => field.id === second.id ? { ...field, displayed: true, displayedGrid: false } : field) };
        expect(names(gridFields(customizedTab(hidden, { fieldIds: [second.id] })))).toEqual([second.columnName]);
    });
    it("keeps the dictionary's columns when none is chosen, or none is in the tab any more", () => {
        expect(customizedTab(tab, { fieldIds: [] })).toBe(tab);
        expect(customizedTab(tab, { fieldIds: [-1] })).toBe(tab);
    });
    it("is followed by a CSV export, without its read-only columns", () => {
        const open = { ...tab, fields: tab.fields.map((field) => ({ ...field, readOnly: field.id === second.id })) };
        expect(names(csvFields(customizedTab(open, { fieldIds: [third.id, second.id, first.id] }))))
            .toEqual(names([third, first].filter((field) => csvFields(open).some((other) => other.id === field.id))));
    });
});

it("customizedQuickForm orders the fields, one not in the layout last", () => {
    const quick = { ...tab, fields: [first, second, third] };
    expect(names(gridFields(customizedQuickForm(quick, { fieldIds: [third.id, first.id] }))))
        .toEqual(names([third, first, second]));
});

describe("withoutEmptyColumns", () => {
    const fields = [first, second].map((field) => ({ ...field, readOnly: false, mandatory: false, mandatoryLogic: "", displayLogic: "", readOnlyLogic: "" }));
    const filled = { values: { [first.columnName]: "a", [second.columnName]: null } };
    it("hides a column with no value in any record", () => {
        expect(names(withoutEmptyColumns(fields, [filled]))).toEqual([first.columnName]);
        expect(withoutEmptyColumns(fields, [])).toEqual(fields);
    });
    it("keeps one being filled in, or that a new record needs", () => {
        expect(withoutEmptyColumns(fields, [filled], { values: { [second.columnName]: "b" }, isNew: false })).toHaveLength(2);
        const needed = [fields[0], { ...fields[1], mandatory: true }];
        expect(withoutEmptyColumns(needed, [filled], { values: {}, isNew: true })).toHaveLength(2);
        expect(withoutEmptyColumns(needed, [filled], { values: {}, isNew: false })).toHaveLength(1);
    });
});

describe("moving between and within the lists", () => {
    it("moves across, before the given one or at the end", () => {
        expect(moveAcross([1, 2, 3], [7, 8], [1, 3], 8)).toEqual({ from: [2], to: [7, 1, 3, 8] });
        expect(moveAcross([1, 2], [7], [2])).toEqual({ from: [1], to: [7, 2] });
    });
    it("moves up and down together, stopping at the ends", () => {
        expect(moveWithin([1, 2, 3, 4], [2, 3], -1)).toEqual([2, 3, 1, 4]);
        expect(moveWithin([1, 2, 3, 4], [2, 3], 1)).toEqual([1, 4, 2, 3]);
        expect(moveWithin([1, 2, 3], [1, 2], -1)).toEqual([1, 2, 3]);
    });
});

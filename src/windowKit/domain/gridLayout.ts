import type {FieldDefinition, TabDefinition} from "../../rest/types";
import {isToolbarOnlyButton} from "./tabLayout";
import {contextText, type RecordValues} from "./fieldValue";

// A user's own layout of a tab's grid, as ZK's Customize makes it (AD_Tab_Customization).
export interface GridLayout {
    // The columns, in order. None: the dictionary's own.
    fieldIds: number[];
    // Their widths in px, for the ones saved with one.
    widths?: Record<number, number>;
    // How the tab opens; as the dictionary says when not given.
    mode?: "grid" | "form";
    hideEmpty?: boolean;
}

// AD_Tab_Customization.Custom: the field ids, then, after a semicolon, their widths in the same
// order ("9457,9456;493px,103px"). A width can be missing.
export const parseCustom = (custom: string): Pick<GridLayout, "fieldIds" | "widths"> => {
    const [ ids, widthTexts ] = custom.split(";").map((part) => part.split(",").map((text) => text.trim()));
    const widths: Record<number, number> = {};
    const fieldIds: number[] = [];
    ids.forEach((text, index) => {
        const id = Number(text);
        if(text === "" || !Number.isInteger(id)) return;
        fieldIds.push(id);
        const width = parseInt(widthTexts?.[index] ?? "", 10);
        if(width > 0) widths[id] = width;
    });
    return Object.keys(widths).length > 0 ? { fieldIds, widths } : { fieldIds };
}

// The fields a user can choose from for the grid: those shown in either the form or the grid.
export const choosableFields = (tab: TabDefinition): FieldDefinition[] =>
    tab.fields.filter((field) => (field.displayed || field.displayedGrid) && !isToolbarOnlyButton(field));

// `resized`: widths dragged since, over the layout's.
const withWidths = (field: FieldDefinition, layout: GridLayout | undefined, resized: Record<number, number> | undefined): FieldDefinition =>
    ({ ...field, gridWidth: resized?.[field.id] ?? layout?.widths?.[field.id] });

// The tab with its grid laid out as the user chose: only the chosen columns, in their order, a
// column the dictionary keeps out of the grid included.
export const customizedTab = (tab: TabDefinition, layout?: GridLayout, resized?: Record<number, number>): TabDefinition => {
    const places = new Map(choosableFields(tab).flatMap((field) => {
        const place = layout?.fieldIds.indexOf(field.id) ?? -1;
        return place < 0 ? [] : [[field.id, place] as const];
    }));
    // None of them left in the tab (or none chosen): the dictionary's own columns.
    if(places.size === 0) return resized ? { ...tab, fields: tab.fields.map((field) => withWidths(field, undefined, resized)) } : tab;
    return {
        ...tab,
        customized: true,
        hideEmptyColumns: layout?.hideEmpty,
        fields: tab.fields.map((field) => ({
            ...withWidths(field, layout, resized),
            displayedGrid: places.has(field.id),
            seqNoGrid: places.get(field.id) ?? field.seqNoGrid,
        })),
    };
}

// The Quick Form's (quickFormTab): the user sets its columns' order and widths, and a field not in
// the layout goes last, as ZK's.
export const customizedQuickForm = (tab: TabDefinition, layout?: GridLayout, resized?: Record<number, number>): TabDefinition => ({
    ...tab,
    fields: tab.fields.map((field) => {
        const place = layout?.fieldIds.indexOf(field.id) ?? -1;
        const count = layout?.fieldIds.length ?? 0;
        return { ...withWidths(field, layout, resized), seqNoGrid: count === 0 ? field.seqNoGrid : place < 0 ? count + field.seqNoGrid : place };
    }),
});

// ZK's Auto Hide Empty Column: the columns with a value in some record shown. The record being
// edited counts with its `values`, and a new one keeps the columns it may have to be filled in.
export const withoutEmptyColumns = (fields: FieldDefinition[], records: { values: RecordValues }[],
                                    edited?: { values: RecordValues; isNew: boolean }): FieldDefinition[] => {
    if(records.length === 0 && !edited?.isNew) return fields;
    const all = edited ? [...records, edited] : records;
    return fields.filter((field) => all.some(({ values }) => {
        const value = values[field.columnName];
        return value !== undefined && value !== null && (typeof value === "boolean" || contextText(value).trim() !== "");
    }) || (edited?.isNew && !field.readOnly && (field.mandatory || [field.mandatoryLogic, field.displayLogic, field.readOnlyLogic].some((logic) => logic !== ""))));
}

// Moves the chosen ids out of one list and into another, before `before`, or at its end.
export const moveAcross = (from: number[], to: number[], chosen: number[], before?: number): { from: number[]; to: number[] } => {
    const moved = from.filter((id) => chosen.includes(id));
    const at = before === undefined ? -1 : to.indexOf(before);
    const place = at < 0 ? to.length : at;
    return { from: from.filter((id) => !chosen.includes(id)), to: [...to.slice(0, place), ...moved, ...to.slice(place)] };
}

// Moves the chosen ids one place up or down, those already at that end staying.
export const moveWithin = (list: number[], chosen: number[], by: 1 | -1): number[] => {
    const next = [...list];
    const places = next.map((_, index) => index);
    for(const index of by < 0 ? places : places.reverse()) {
        const other = next[index + by];
        if(other === undefined || !chosen.includes(next[index]) || chosen.includes(other)) continue;
        next[index + by] = next[index];
        next[index] = other;
    }
    return next;
}

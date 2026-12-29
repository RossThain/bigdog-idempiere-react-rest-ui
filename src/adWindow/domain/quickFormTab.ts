import type {TabDefinition} from "../../rest/types";

// ZK's Quick Form shows only the fields marked for it (AD_Field.IsQuickForm), whether the grid shows
// them or not, in grid order. Undefined for a tab with none, or a read-only one: it has no Quick Form.
export const quickFormTab = (tab: TabDefinition, readOnly: boolean): TabDefinition | undefined => {
    const fields = tab.fields.filter((field) => field.quickForm);
    return readOnly || fields.length === 0 ? undefined
        : { ...tab, fields: fields.map((field) => ({ ...field, displayedGrid: true })) };
}

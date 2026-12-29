import {create} from "zustand";
import {DISPLAY_TYPE, type FieldDefinition} from "../../rest/types";
import {forgetListValues} from "./listValues";
import {PAYMENT_RULES} from "./paymentRules";

// ReQuery on a field's menu: its editor reads the choices again. Counted by what the choices are of.
const useRefreshes = create<Record<string, number>>(() => ({}));

const listKey = (referenceId: number | undefined) => `list:${referenceId ?? ""}`;
const tableKey = (field: FieldDefinition) => `${field.displayType}:${field.columnName}:${field.id}`;

export const refreshLookup = (field: FieldDefinition) => {
    const isPayment = field.displayType === DISPLAY_TYPE.payment;
    const isList = isPayment || field.displayType === DISPLAY_TYPE.list || field.displayType === DISPLAY_TYPE.radioGroupList;
    const referenceId = isPayment ? PAYMENT_RULES : field.referenceValueId;
    if(isList && referenceId !== undefined) forgetListValues(referenceId);
    const key = isList ? listKey(referenceId) : tableKey(field);
    useRefreshes.setState((counts) => ({ [key]: (counts[key] ?? 0) + 1 }));
}

// Changes each time the choices are to be read again.
export const useTableRefresh = (field: FieldDefinition): number => useRefreshes((counts) => counts[tableKey(field)] ?? 0);
export const useListRefresh = (referenceId: number | undefined): number => useRefreshes((counts) => counts[listKey(referenceId)] ?? 0);

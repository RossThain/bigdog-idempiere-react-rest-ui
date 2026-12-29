import {useCallback} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import {getProductLocatorIds} from "../../rest/locators";
import type {LookupChoice} from "../../rest/lookups";
import type {FieldDefinition} from "../../rest/types";
import {locatorFilter, locatorLimits} from "./locators";
import type {VariableResolver} from "./logicEvaluator";
import useLookup from "./useLookup";

export interface Locators {
    // False when the field's choices can't be read here.
    available: boolean;
    // The record's warehouse, 0 for none.
    warehouseId: number;
    search: (text: string | undefined, top: number) => Promise<LookupChoice[]>;
}

// The locators a field may choose with the record's current values.
const useLocators = (field: FieldDefinition, resolve: VariableResolver | undefined, enabled: boolean): Locators => {
    const { source, search: searchLookup } = useLookup(field, resolve, enabled);
    const { warehouseId, productId } = locatorLimits(field.columnName, resolve);
    const search = useCallback(async (text: string | undefined, top: number) => {
        const productLocatorIds = productId > 0 ? await runEnvRequest((authToken) => getProductLocatorIds(authToken, productId)) : [];
        return searchLookup(text, top, locatorFilter({ warehouseId, productId }, productLocatorIds));
    }, [searchLookup, warehouseId, productId]);
    return { available: source !== null, warehouseId, search };
}

export default useLocators;

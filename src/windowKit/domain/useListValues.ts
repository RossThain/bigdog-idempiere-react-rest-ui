import {useEffect, useState} from "react";
import type {ListValue} from "../../rest/references";
import {listValues} from "./listValues";
import {useListRefresh} from "./lookupRefresh";

// A list field's values; empty until they have loaded, or when the field has no list.
const useListValues = (referenceId: number | undefined): ListValue[] => {
    const [ loaded, setLoaded ] = useState<{ referenceId: number; values: ListValue[] }>();
    const refreshed = useListRefresh(referenceId);
    useEffect(() => {
        if(referenceId === undefined) return;
        let cancelled = false;
        listValues(referenceId)
            .then((values) => { if(!cancelled) setLoaded({ referenceId, values }); })
            .catch(() => undefined);
        return () => { cancelled = true; };
    }, [referenceId, refreshed]);
    return loaded && loaded.referenceId === referenceId ? loaded.values : [];
}

export default useListValues;

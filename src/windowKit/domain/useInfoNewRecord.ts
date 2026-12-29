import {createElement, useEffect, useState, type ReactNode} from "react";
import {contextNumber, CTX} from "../../env/context";
import useEnv from "../../env/useEnv";
import {useQuickEntryDialog} from "../../registry/quickEntry";
import type {InfoDefinition} from "../../rest/types";
import type {VariableResolver} from "./logicEvaluator";
import {quickEntryWindow} from "./quickEntryWindow";

export interface InfoNewRecord {
    // Opens quick entry; undefined where the info window's records can't be added so, and New Record isn't shown.
    onNew?: () => void;
    // Quick entry, while it is open.
    dialog?: ReactNode;
}

const NOTHING: VariableResolver = () => "";

// An info window's New Record, as ZK's (`InfoWindow.hasNew`, `newRecordAction`): quick entry of the
// window its records open in. Saved, `onSaved` searches again; the new record isn't chosen.
const useInfoNewRecord = (definition: InfoDefinition | undefined, { isSOTrx, resolve = NOTHING, locale, onSaved }:
    { isSOTrx: boolean; resolve?: VariableResolver; locale?: string; onSaved: () => void }): InfoNewRecord => {
    const QuickEntry = useQuickEntryDialog();
    const roleId = useEnv((state) => contextNumber(state.context, CTX.roleId));
    const [ found, setFound ] = useState<{ definition: InfoDefinition; windowId?: number }>();
    const [ open, setOpen ] = useState(false);
    useEffect(() => {
        // The general search has none, as ZK's.
        if(!definition || definition.general || !definition.tableId || roleId === undefined) return;
        let cancelled = false;
        const own = (isSOTrx ? undefined : definition.purchaseWindowId) ?? definition.windowId;
        quickEntryWindow(definition.tableId, roleId, isSOTrx, own)
            .then((windowId) => { if(!cancelled) setFound({ definition, windowId }); }, () => undefined);
        return () => { cancelled = true; };
    }, [definition, roleId, isSOTrx]);

    const windowId = found && found.definition === definition ? found.windowId : undefined;
    if(!QuickEntry || windowId === undefined) return {};
    return {
        onNew: () => setOpen(true),
        dialog: open ? createElement(QuickEntry, { windowId, isSOTrx, resolve, locale, onClose: () => setOpen(false),
            onSaved: () => {
                setOpen(false);
                onSaved();
            } }) : undefined,
    };
}

export default useInfoNewRecord;

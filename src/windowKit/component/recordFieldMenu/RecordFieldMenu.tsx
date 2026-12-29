import {createElement, useEffect, useState} from "react";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import {CTX} from "../../../env/context";
import runEnvRequest from "../../../env/runEnvRequest";
import useEnv from "../../../env/useEnv";
import {getLookupChoice} from "../../../rest/lookups";
import type {FieldDefinition, RecordValue} from "../../../rest/types";
import {getLinkedId} from "../../../rest/zoom";
import FieldMenu, {type FieldMenuProps} from "../fieldMenu/FieldMenu";
import LocationDialog from "../locationDialog/LocationDialog";
import {contextText} from "../../domain/fieldValue";
import type {VariableResolver} from "../../domain/logicEvaluator";
import {refreshLookup} from "../../domain/lookupRefresh";
import {lookupSource} from "../../domain/lookups";
import {loadFieldRights, type FieldRights} from "../../domain/fieldRights";
import ValuePreferenceDialog from "../valuePreferenceDialog/ValuePreferenceDialog";
import {useQuickEntryDialog} from "../../../registry/quickEntry";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "recordFieldMenu" as const;

export interface RecordFieldMenuProps {
    at: IContextMenuPoint;
    // Where the field is, for its Value Preference: a window, a process, or one opened from the other.
    windowId?: number;
    processId?: number;
    field: FieldDefinition;
    value: RecordValue;
    editable: boolean;
    // Its text is HTML.
    html?: boolean;
    // Shows the field's changes, where it has them.
    onChangeLog?: (rights: FieldRights) => void;
    resolve: VariableResolver;
    locale?: string;
    onValueChange: (value: RecordValue) => void;
    // The value's record has another name now: not a change to this one.
    onRename: (value: RecordValue) => void;
    onMessage: (text: string, error: boolean) => void;
    onClose: () => void;
}

type Shown = { dialog: "preference" | "new" | "update" } | { dialog: "location"; addressId: number };

// The right-click menu of a field a record is chosen or kept in, a window's or a process's, and the dialogs
// it opens.
const DefaultRecordFieldMenu = ({ at, windowId, processId, field, value, editable, html, onChangeLog, resolve, locale, onValueChange, onRename, onMessage, onClose }: RecordFieldMenuProps) => {
    const quickEntryDialog = useQuickEntryDialog();
    const loginContext = useEnv((state) => state.context);
    const roleId = Number(contextText(loginContext[CTX.roleId]));
    const isSOTrx = resolve("IsSOTrx") !== "N";
    // The menu waits for these, so it doesn't change under the mouse.
    const [ rights, setRights ] = useState<FieldRights>();
    const [ shown, setShown ] = useState<Shown>();
    useEffect(() => {
        let cancelled = false;
        loadFieldRights(field, roleId, isSOTrx).then((read) => { if(!cancelled) setRights(read); });
        return () => { cancelled = true; };
    }, [field, roleId, isSOTrx]);
    if(!rights) return null;

    const valueId = typeof value === "object" && value !== null && Number(value.id) > 0 ? Number(value.id) : undefined;
    // The record under its name as it is now.
    const named = async (id: number): Promise<RecordValue> => {
        const source = await lookupSource(field);
        const choice = source && await runEnvRequest((authToken) => getLookupChoice(authToken, source, id));
        return { id, identifier: choice?.name ?? String(id) };
    };
    const failed = (error: unknown) => onMessage(String(error), true);
    const onEntered = (id: number) => {
        onClose();
        refreshLookup(field);
        named(id).then(id === valueId ? onRename : onValueChange).catch(failed);
    };

    switch(shown?.dialog) {
        case "preference": return <ValuePreferenceDialog field={field} value={value} preferenceType={rights.preferenceType} windowId={windowId} processId={processId} locale={locale}
            clientId={Number(contextText(loginContext[CTX.clientId]))} userId={Number(contextText(loginContext[CTX.userId]))}
            organizationId={Number(resolve("AD_Org_ID") || resolve("#AD_Org_ID") || 0)} onClose={onClose}
            onDone={(text, error) => {
                onClose();
                onMessage(text, error);
            }} />;
        case "location": return <LocationDialog addressId={shown.addressId} onClose={onClose}
            onSaved={() => {
                onClose();
                if(valueId !== undefined) named(valueId).then(onRename).catch(failed);
            }} />;
        case "new":
        case "update": return quickEntryDialog && createElement(quickEntryDialog, { windowId: rights.quickEntryWindowId!, recordId: shown.dialog === "update" ? valueId : undefined,
            isSOTrx, resolve, locale, onSaved: onEntered, onClose });
    }

    const showLocation = () => {
        runEnvRequest((authToken) => getLinkedId(authToken, "C_BPartner_Location", valueId!, "C_Location_ID"))
            .then((addressId) => addressId === undefined ? onClose() : setShown({ dialog: "location", addressId }))
            .catch((error: unknown) => {
                onClose();
                failed(error);
            });
    };
    const more: FieldMenuProps["more"] = [];
    if(onChangeLog) more.push({ entry: "changeLog", onClick: () => onChangeLog(rights) });
    if(rights.preferenceType !== "N") more.push({ entry: "preference", onClick: editable ? () => setShown({ dialog: "preference" }) : undefined });
    if(rights.quickEntryWindowId !== undefined && quickEntryDialog && rights.canAdd) more.push(
        { entry: "new", onClick: editable ? () => setShown({ dialog: "new" }) : undefined });
    if(rights.quickEntryWindowId !== undefined && quickEntryDialog) more.push(
        { entry: "update", onClick: editable && valueId !== undefined ? () => setShown({ dialog: "update" }) : undefined });
    if(rights.isPartnerLocation) more.push({ entry: "location", onClick: valueId !== undefined ? showLocation : undefined });
    return <FieldMenu at={at} field={field} value={value} readOnly={!editable} locale={locale} isSOTrx={isSOTrx} more={more}
                      html={html}
                      onValueChange={onValueChange} onRename={onRename} onMessage={(text) => onMessage(text, true)} onClose={onClose} />;
}

const RecordFieldMenu = (props: RecordFieldMenuProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordFieldMenu}
        props={props}
    />
}

RecordFieldMenu.key = KEY;
RecordFieldMenu.Default = DefaultRecordFieldMenu;

export default RecordFieldMenu;

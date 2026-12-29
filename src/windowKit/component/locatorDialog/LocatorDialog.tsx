import './locatorDialog.css'
import {useEffect, useState, type RefObject} from "react";
import idempiere from "idempiere-rest-client";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import ISelector from "../../../components/selector/ISelector";
import runEnvRequest from "../../../env/runEnvRequest";
import {getLocator, getOrCreateLocator, getWarehouseKey, type Locator, type WarehouseKey} from "../../../rest/locators";
import type {LookupChoice} from "../../../rest/lookups";
import {DISPLAY_TYPE, type FieldDefinition, type Lookup, type RecordValue} from "../../../rest/types";
import {locatorKey} from "../../domain/locators";
import plainField from "../../domain/plainField";
import DialogField from "../dialogField/DialogField";
import FieldDialog from "../fieldDialog/FieldDialog";
import FieldEditor from "../fieldEditor/FieldEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "locatorDialog" as const;

export interface LocatorDialogProps {
    // The field it opens over.
    over: RefObject<HTMLElement | null>;
    title: string;
    value: RecordValue;
    // The only warehouse to choose from, 0 for any.
    warehouseId: number;
    // The locators that may be chosen.
    search: (text: string | undefined, top: number) => Promise<LookupChoice[]>;
    locale?: string;
    onChoose: (locator: Lookup | null) => void;
    onClose: () => void;
}

const LOCATOR = plainField(1, "M_Locator_ID", "Locator", DISPLAY_TYPE.locator);
const WAREHOUSE = plainField(2, "M_Warehouse_ID", "Warehouse", DISPLAY_TYPE.tableDir);
const TYPE = plainField(3, "M_LocatorType_ID", "Locator Type", DISPLAY_TYPE.tableDir);
const AISLE = plainField(4, "X", "Aisle (X)", DISPLAY_TYPE.string);
const BIN = plainField(5, "Y", "Bin (Y)", DISPLAY_TYPE.string);
const LEVEL = plainField(6, "Z", "Level (Z)", DISPLAY_TYPE.string);
const SEARCH_KEY = plainField(7, "Value", "Key", DISPLAY_TYPE.string);

const MAX_CHOICES = 1000;
const NONE: LookupChoice = { id: 0, name: "" };
const EMPTY: Locator = { id: 0, value: "", warehouse: null, type: null, x: "", y: "", z: "" };
const NEW: Locator = { ...EMPTY, x: "0", y: "0", z: "0" };

// ZK's locator dialog (WLocatorDialog): choose a locator and see where it is, or create one. A new
// one's search key follows its warehouse and place until it is typed over.
const DefaultLocatorDialog = ({ over, title, value, warehouseId, search, locale, onChoose, onClose }: LocatorDialogProps) => {
    const [ choices, setChoices ] = useState<LookupChoice[]>([]);
    const [ chosen, setChosen ] = useState<LookupChoice>(typeof value === "object" && value !== null
        ? { id: Number(value.id), name: value.identifier } : NONE);
    const [ creating, setCreating ] = useState(false);
    const [ shown, setShown ] = useState<Locator>(EMPTY);
    const [ warehouse, setWarehouse ] = useState<WarehouseKey>();
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    const failed = (e: unknown) => setError(idempiere.restError(e).message);

    useEffect(() => {
        let cancelled = false;
        search(undefined, MAX_CHOICES).then((found) => { if(!cancelled) setChoices(found); })
            .catch((e: unknown) => { if(!cancelled) failed(e); });
        return () => { cancelled = true; };
        // What may be chosen doesn't change while it is open.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    // Where the chosen one is.
    useEffect(() => {
        if(creating || chosen.id === 0) return;
        let cancelled = false;
        runEnvRequest((authToken) => getLocator(authToken, chosen.id))
            .then((locator) => { if(!cancelled) setShown(locator ?? EMPTY); })
            .catch((e: unknown) => { if(!cancelled) failed(e); });
        return () => { cancelled = true; };
    }, [chosen.id, creating]);

    const newWarehouseId = creating ? Number(shown.warehouse?.id ?? 0) : 0;
    useEffect(() => {
        if(newWarehouseId === 0) return;
        let cancelled = false;
        runEnvRequest((authToken) => getWarehouseKey(authToken, newWarehouseId)).then((key) => {
            if(cancelled) return;
            setWarehouse(key);
            setShown((now) => ({ ...now, value: locatorKey(key, now) }));
        }).catch((e: unknown) => { if(!cancelled) failed(e); });
        return () => { cancelled = true; };
    }, [newWarehouseId]);

    const change = (changed: Partial<Locator>) => setShown((now) => {
        const next = { ...now, ...changed };
        return "x" in changed || "y" in changed || "z" in changed ? { ...next, value: locatorKey(warehouse, next) } : next;
    });
    const options = [NONE, ...(chosen.id > 0 && !choices.some(({ id }) => id === chosen.id) ? [chosen] : []), ...choices];
    const missing = (part: RecordValue) => creating && (part === null || part === "");
    const ok = () => {
        if(!creating) return onChoose(chosen.id > 0 ? { id: chosen.id, identifier: chosen.name } : null);
        setBusy(true);
        setError(undefined);
        runEnvRequest((authToken) => getOrCreateLocator(authToken, shown))
            .then((locator) => onChoose({ id: locator.id, identifier: locator.value }))
            .catch(failed).finally(() => setBusy(false));
    };
    const line = (field: FieldDefinition, part: RecordValue, onChange: (value: RecordValue) => void, mandatory = true, locked = false) =>
        <DialogField field={field} mandatory={creating && mandatory} missing={mandatory && missing(part)}>
            <FieldEditor windowId={0} field={field} value={part} readOnly={!creating || busy || locked} mandatory={mandatory} locale={locale}
                         onValueChange={onChange} />
        </DialogField>;
    const lookup = (part: RecordValue) => typeof part === "object" ? part : null;
    const text = (part: RecordValue) => String(part ?? "");

    return (
        <FieldDialog className={KEY} over={over} title={title} error={error} busy={busy} onOk={ok} onClose={onClose}
                     okDisabled={[shown.warehouse, shown.x, shown.y, shown.z, shown.value].some(missing)}>
            <DialogField field={LOCATOR}>
                <ISelector className="fieldEditor" aria-label={LOCATOR.name} options={options} disabled={creating || busy}
                           selectedIndex={options.findIndex(({ id }) => id === chosen.id)}
                           optionToString={(option) => (option as LookupChoice).name}
                           onSelect={(option) => {
                               setShown(EMPTY);
                               setChosen(option as LookupChoice);
                           }} />
            </DialogField>
            <label className={KEY + "-create"}>
                <ICheckBox isChecked={creating} disabled={busy} onCheckChanged={(checked) => {
                    setCreating(checked);
                    // A new one starts in the warehouse of the one shown.
                    setShown((now) => checked ? { ...NEW, warehouse: now.warehouse } : EMPTY);
                }} />
                {t("Create New Record")}
            </label>
            {line(WAREHOUSE, shown.warehouse, (part) => change({ warehouse: lookup(part) }), true, warehouseId > 0 && shown.warehouse !== null)}
            {line(TYPE, shown.type, (part) => change({ type: lookup(part) }), false)}
            {line(AISLE, shown.x, (part) => change({ x: text(part) }))}
            {line(BIN, shown.y, (part) => change({ y: text(part) }))}
            {line(LEVEL, shown.z, (part) => change({ z: text(part) }))}
            {line(SEARCH_KEY, shown.value, (part) => change({ value: text(part) }))}
        </FieldDialog>
    );
}

const LocatorDialog = (props: LocatorDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLocatorDialog}
        props={props}
    />
}

LocatorDialog.key = KEY;
LocatorDialog.Default = DefaultLocatorDialog;

export default LocatorDialog;

import './attributeSetDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import IButton from "../../../components/button/IButton";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IInput from "../../../components/input/IInput";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ISelector from "../../../components/selector/ISelector";
import type {Attribute, InstanceStock} from "../../../rest/attributeSets";
import {DISPLAY_TYPE, type Lookup} from "../../../rest/types";
import useAttributeSet from "../../domain/useAttributeSet";
import plainField from "../../domain/plainField";
import AttributeValueEditor from "../attributeValueEditor/AttributeValueEditor";
import FieldEditor from "../fieldEditor/FieldEditor";
import FormCell from "../formCell/FormCell";
import FormLabel from "../formLabel/FormLabel";
import InstanceStockDialog from "../instanceStockDialog/InstanceStockDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "attributeSetDialog" as const;

export interface AttributeSetDialogProps {
    // The field's instance, 0 for none.
    instanceId: number;
    productId: number;
    // The product window's own field: the product's attributes, rather than an instance's.
    productWindow: boolean;
    // The field is a movement's, whose instances are chosen from its locator's warehouse.
    movement: boolean;
    locale?: string;
    // The record the field is on.
    resolve: (name: string) => string | undefined;
    // `locator`: where the chosen stock is.
    onChoose: (instance: Lookup | null, locator?: Lookup) => void;
    onClose: () => void;
}

const DESCRIPTION = plainField(1, "Description", "Description", DISPLAY_TYPE.string);
const LOT = plainField(2, "Lot", "Lot No", DISPLAY_TYPE.string);
const LOTS = plainField(3, "M_Lot_ID", "Lot", DISPLAY_TYPE.tableDir);
const SER_NO = plainField(4, "SerNo", "Serial No", DISPLAY_TYPE.string);
const GUARANTEE_DATE = plainField(5, "GuaranteeDate", "Guarantee Date", DISPLAY_TYPE.date);

interface Named {
    id: number;
    name: string;
}

const NONE: Named = { id: 0, name: "" };

const nameOf = (option: unknown) => (option as Named).name;

// ZK's attribute dialog (WPAttributeDialog): the attributes, lot, serial number and guarantee date of
// a product's attribute set, for a new instance or the field's own, or one chosen from stock. In the
// product window, the product's attributes, new or shared with another product. ZK's New buttons,
// which take the next lot or serial number, aren't here: see docs/backend-limitations.md.
const DefaultAttributeSetDialog = ({ instanceId, productId, productWindow, movement, locale, resolve, onChoose, onClose }: AttributeSetDialogProps) => {
    const model = useAttributeSet({ instanceId, productId, productWindow, setId: Number(resolve("M_AttributeSet_ID") || 0), locale });
    const [ choosingStock, setChoosingStock ] = useState(false);
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => dialog.current?.focus(), []);

    const { set, instance, editing, busy } = model;
    const idOf = (name: string) => Number(resolve(name) || 0);
    const save = () => {
        // Nothing opened for editing: the instance is taken as it is.
        if(!editing) return onChoose({ id: instance.id, identifier: instance.description });
        model.save().then((saved) => { if(saved) onChoose({ id: saved.id, identifier: saved.description }); });
    };
    const chooseStock = (stock: InstanceStock) => onChoose(
        stock.instanceId === 0 ? null : { id: stock.instanceId, identifier: stock.description },
        stock.locator.id > 0 ? { id: stock.locator.id, identifier: stock.locator.name } : undefined);
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key === "Escape" && !event.defaultPrevented && !busy) onClose();
    };
    // A reference attribute's rule reads the others by their name, then the record.
    const resolveValue = (name: string) => model.resolve(name) ?? resolve(name);
    const lots = [NONE, ...model.lots];
    const products = [NONE, ...model.productInstances];

    const editor = (attribute: Attribute) =>
        <AttributeValueEditor key={attribute.id} attribute={attribute} value={model.values[attribute.id] ?? null} readOnly={!editing || busy}
                              locale={locale} resolve={resolveValue} onValueChange={(value) => model.setValue(attribute.id, value)} />;

    return <>
        <IOverlay>
            <IDialog ref={dialog} tabIndex={-1} role="dialog" aria-label={t("Attribute Set Instance")} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading>{t("Attribute Set Instance")}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    {!set && !model.error && <div role="status">{t("Loading…")}</div>}
                    {set && <>
                        <div className={KEY + "-choose"}>
                            <label className={KEY + "-edit"}>
                                <ICheckBox isChecked={editing} disabled={busy || !model.canWrite || (productWindow && instance.id === 0)}
                                           onCheckChanged={model.setEditing} />
                                {instance.id === 0 && !productWindow ? t("New Record") : t("Edit Record")}
                            </label>
                            {productWindow
                                ? <ISelector aria-label={t("Existing")} options={products} disabled={busy}
                                             selectedIndex={products.findIndex((option) => option.id === instance.id)} optionToString={nameOf}
                                             onSelect={(option) => { if((option as Named).id) model.openInstance((option as Named).id); }} />
                                : <IButton buttonType={IButton.type.Muted} disabled={busy} onClick={() => setChoosingStock(true)}>
                                    {t("Select existing record")}
                                </IButton>}
                        </div>
                        <div className={KEY + "-fields"}>
                            {model.attributes.map(editor)}
                            {!productWindow && set.lot && <>
                                <FormLabel field={LOT} mandatory={set.lotMandatory} />
                                <FormCell missing={editing && set.lotMandatory && instance.lot === ""}>
                                    <IInput className="fieldEditor" aria-label={LOT.name} value={instance.lot}
                                            readOnly={!editing || busy || instance.lotId !== undefined}
                                            onInputChange={(lot) => model.change({ lot })} />
                                </FormCell>
                                <FormLabel field={LOTS} />
                                <FormCell>
                                    <ISelector className="fieldEditor" aria-label={LOTS.name} options={lots} disabled={!editing || busy}
                                               selectedIndex={lots.findIndex((lot) => lot.id === (instance.lotId ?? 0))} optionToString={nameOf}
                                               onSelect={(option) => {
                                                   const lot = option as Named;
                                                   model.change(lot.id ? { lotId: lot.id, lot: lot.name } : { lotId: undefined });
                                               }} />
                                </FormCell>
                            </>}
                            {!productWindow && set.serNo && <>
                                <FormLabel field={SER_NO} mandatory={set.serNoMandatory} />
                                <FormCell missing={editing && set.serNoMandatory && instance.serNo === ""}>
                                    <IInput className="fieldEditor" aria-label={SER_NO.name} value={instance.serNo} readOnly={!editing || busy}
                                            onInputChange={(serNo) => model.change({ serNo })} />
                                </FormCell>
                            </>}
                            {!productWindow && set.guaranteeDate && <>
                                <FormLabel field={GUARANTEE_DATE} mandatory={set.guaranteeDateMandatory} />
                                <FormCell missing={editing && set.guaranteeDateMandatory && !instance.guaranteeDate}>
                                    <FieldEditor windowId={0} field={GUARANTEE_DATE} value={instance.guaranteeDate ?? null}
                                                 readOnly={!editing || busy} mandatory={set.guaranteeDateMandatory} locale={locale}
                                                 onValueChange={(date) => model.change({ guaranteeDate: date ? String(date) : undefined })} />
                                </FormCell>
                            </>}
                            <FormLabel field={DESCRIPTION} />
                            <FormCell><IInput className="fieldEditor" aria-label={DESCRIPTION.name} value={instance.description} readOnly /></FormCell>
                        </div>
                    </>}
                    {model.error && <IErrorMessage>{model.error}</IErrorMessage>}
                </IDialogContent>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={!set || busy || !model.canWrite || (!editing && instance.id === 0)} onOk={save} onCancel={onClose}>
                        {set && productWindow &&
                            <IDialogButton disabled={busy || !model.canWrite || instance.id === 0} onClick={model.startNew}>{t("New Record")}</IDialogButton>}
                    </IConfirmPanel>
                </IDialogFooter>
            </IDialog>
        </IOverlay>
        {choosingStock &&
            <InstanceStockDialog productId={productId} warehouseId={idOf("M_Warehouse_ID")} locatorId={movement ? idOf("M_Locator_ID") : 0}
                                 documentTypeId={idOf("C_DocType_ID")} partnerId={idOf("C_BPartner_ID")} locale={locale}
                                 onChoose={chooseStock} onCancel={() => {
                                     setChoosingStock(false);
                                     dialog.current?.focus();
                                 }} />}
    </>;
}

const AttributeSetDialog = (props: AttributeSetDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAttributeSetDialog}
        props={props}
    />
}

AttributeSetDialog.key = KEY;
AttributeSetDialog.Default = DefaultAttributeSetDialog;

export default AttributeSetDialog;

import './instanceStockDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import idempiere from "idempiere-rest-client";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import runEnvRequest from "../../../env/runEnvRequest";
import {getInstanceStock, getLocatorWarehouse, getShelfLife, getWarehouseName, takesAnyWarehouse,
    type InstanceStock, type ShelfLife} from "../../../rest/attributeSets";
import {DISPLAY_TYPE, type InfoColumn} from "../../../rest/types";
import {stockChoices} from "../../domain/instanceStock";
import plainField from "../../domain/plainField";
import InfoGrid from "../infoGrid/InfoGrid";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "instanceStockDialog" as const;

export interface InstanceStockDialogProps {
    productId: number;
    // The record's, 0 for none: its warehouse's stock is listed, or its locator's warehouse's; every
    // warehouse's for a receipt or a cost adjustment.
    warehouseId: number;
    locatorId: number;
    documentTypeId: number;
    // Whose shelf life limits apply, 0 for none.
    partnerId: number;
    locale?: string;
    onChoose: (stock: InstanceStock) => void;
    onCancel: () => void;
}

const COLUMNS: InfoColumn[] = ([
    ["Description", "Description", DISPLAY_TYPE.string], ["Lot", "Lot No", DISPLAY_TYPE.string], ["SerNo", "Serial No", DISPLAY_TYPE.string],
    ["GuaranteeDate", "Guarantee Date", DISPLAY_TYPE.date], ["M_Locator_ID", "Locator", DISPLAY_TYPE.string],
    ["QtyAvailable", "Available Quantity", DISPLAY_TYPE.quantity], ["QtyOnHand", "On Hand Quantity", DISPLAY_TYPE.quantity],
    ["QtyReserved", "Reserved Quantity", DISPLAY_TYPE.quantity], ["QtyOrdered", "Ordered Quantity", DISPLAY_TYPE.quantity],
    ["GoodForDays", "Good for Days", DISPLAY_TYPE.integer], ["ShelfLifeDays", "Shelf Life Days", DISPLAY_TYPE.integer],
    ["ShelfLifeRemainingPct", "Remaining Shelf Life %", DISPLAY_TYPE.integer],
] as const).map(([columnName, name, displayType], index) => ({ ...plainField(index + 1, columnName, name, displayType), queryOperator: "=" }));

interface Loaded {
    stock: InstanceStock[];
    life: ShelfLife;
    warehouseId?: number;
    warehouseName: string;
}

const load = async ({ productId, warehouseId, locatorId, documentTypeId, partnerId }: InstanceStockDialogProps): Promise<Loaded> =>
    runEnvRequest(async (authToken) => {
        const [ stock, life, any, ofLocator ] = await Promise.all([
            getInstanceStock(authToken, productId),
            getShelfLife(authToken, productId, partnerId),
            documentTypeId > 0 ? takesAnyWarehouse(authToken, documentTypeId) : false,
            locatorId > 0 ? getLocatorWarehouse(authToken, locatorId) : undefined,
        ]);
        const listed = ofLocator ?? (any || warehouseId === 0 ? undefined : warehouseId);
        return { stock, life, warehouseId: listed, warehouseName: listed === undefined ? "" : await getWarehouseName(authToken, listed) };
    });

const today = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

// ZK's "Select existing record" (WPAttributeInstance): the product's stock, by attribute set instance
// and locator, to take an instance from.
const DefaultInstanceStockDialog = (props: InstanceStockDialogProps) => {
    const { locale, onChoose, onCancel } = props;
    // What it was opened for doesn't change behind it.
    const [ opened ] = useState(props);
    const [ loaded, setLoaded ] = useState<Loaded>();
    const [ error, setError ] = useState<string>();
    const [ showAll, setShowAll ] = useState(false);
    const [ row, setRow ] = useState(-1);
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => dialog.current?.focus(), []);
    useEffect(() => {
        let cancelled = false;
        load(opened).then((read) => { if(!cancelled) setLoaded(read); })
            .catch((e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); });
        return () => { cancelled = true; };
    }, [opened]);

    const choices = loaded && stockChoices(loaded.stock, loaded.life, loaded.warehouseId, showAll, today());
    const choose = (index: number) => { if(choices?.[index]) onChoose(choices[index].stock); };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key === "Escape" && !event.defaultPrevented) onCancel();
    };
    const heading = "Product Attribute Instance"
        + (loaded ? ": " + [loaded.life.productName, loaded.warehouseName].filter(Boolean).join(" - ") : "");
    return (
        <IOverlay>
            <IDialog fillsPhone ref={dialog} tabIndex={-1} role="dialog" aria-label={heading} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading>{heading}</IDialogHeading>
                <div className={KEY + "-body"}>
                    <label className={KEY + "-all"}>
                        <ICheckBox isChecked={showAll} onCheckChanged={(checked) => {
                            setShowAll(checked);
                            setRow(-1);
                        }} />
                        {t("Show All")}
                    </label>
                    <InfoGrid columns={COLUMNS} records={choices?.map((choice) => choice.record)} row={row} loading={!loaded && !error}
                              locale={locale} onRowSelect={setRow} onRowOpen={choose} />
                    {error && <IErrorMessage>{error}</IErrorMessage>}
                </div>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={!choices?.[row]} onOk={() => choose(row)} onCancel={onCancel} />
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const InstanceStockDialog = (props: InstanceStockDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultInstanceStockDialog}
        props={props}
    />
}

InstanceStockDialog.key = KEY;
InstanceStockDialog.Default = DefaultInstanceStockDialog;

export default InstanceStockDialog;

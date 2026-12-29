import './locationDialog.css'
import {useId, type RefObject} from "react";
import IButton from "../../../components/button/IButton";
import IInput from "../../../components/input/IInput";
import ISelector from "../../../components/selector/ISelector";
import type {Region} from "../../../rest/locations";
import {DISPLAY_TYPE, type Lookup} from "../../../rest/types";
import {askedParts, type AddressPart} from "../../domain/address";
import plainField from "../../domain/plainField";
import useAddress from "../../domain/useAddress";
import DialogField from "../dialogField/DialogField";
import FieldDialog from "../fieldDialog/FieldDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "locationDialog" as const;

export interface LocationDialogProps {
    // The field it opens over; none for a dialog of its own.
    over?: RefObject<HTMLElement | null>;
    // 0 for a new address.
    addressId: number;
    // `renames`: what a business partner's address is named after was changed.
    onSaved: (address: Lookup, renames: boolean) => void;
    onClose: () => void;
}

const NAMES: Record<AddressPart, string> = {
    Address1: "Address 1", Address2: "Address 2", Address3: "Address 3", Address4: "Address 4", Address5: "Address 5",
    Comments: "Comments", City: "City", Postal: "ZIP", Postal_Add: "Additional Zip", C_Region_ID: "Region", C_Country_ID: "Country",
};

const NO_REGION: Region = { id: 0, name: "" };

const nameOf = (option: unknown) => (option as { name: string }).name;

// ZK's address dialog (WLocationDialog): the parts of an address its country asks for, in the country's
// order. Another country or region empties the city, whose known names are suggested as it is typed.
const DefaultLocationDialog = ({ over, addressId, onSaved, onClose }: LocationDialogProps) => {
    const model = useAddress(addressId);
    const cityList = useId();
    const { address, country, countries, regions, busy } = model;
    const parts = country ? askedParts(country) : [];
    const isEmpty = (part: AddressPart) => part === "C_Country_ID" ? address.countryId === 0
        : part === "C_Region_ID" ? address.regionId === 0 : address.texts[part].trim() === "";

    const editor = (part: AddressPart, first: boolean) => {
        if(part === "C_Country_ID") {
            return <ISelector className="fieldEditor" aria-label={t(NAMES[part])} options={countries} disabled={busy} optionToString={nameOf}
                              selectedIndex={countries.findIndex(({ id }) => id === address.countryId)}
                              onSelect={(option) => model.setCountry((option as Region).id)} />;
        }
        if(part === "C_Region_ID") {
            const options = [NO_REGION, ...regions];
            return <ISelector className="fieldEditor" aria-label={country?.regionName || t(NAMES[part])} options={options} disabled={busy}
                              optionToString={nameOf} selectedIndex={options.findIndex(({ id }) => id === address.regionId)}
                              onSelect={(option) => model.setRegion((option as Region).id)} />;
        }
        return <>
            <IInput className="fieldEditor" aria-label={t(NAMES[part])} value={address.texts[part]} readOnly={busy} autoFocus={first}
                    list={part === "City" ? cityList : undefined} autoComplete="off"
                    onInputChange={(text) => model.setText(part, text)} />
            {part === "City" && <datalist id={cityList}>{model.cities.map((city) => <option key={city} value={city} />)}</datalist>}
        </>;
    };

    return (
        <FieldDialog over={over} title={addressId === 0 ? t("Enter new Location/Address") : t("Update Location/Address")} error={model.error} busy={busy}
                     okDisabled={!country || parts.some(({ part, mandatory }) => mandatory && isEmpty(part))}
                     onOk={() => { model.save().then((saved) => { if(saved) onSaved(saved, model.renames); }); }} onClose={onClose}>
            {!country && !model.error && <div role="status">{t("Loading…")}</div>}
            {parts.map(({ part, mandatory }, index) =>
                <DialogField key={part} mandatory={mandatory} missing={mandatory && isEmpty(part)}
                             field={plainField(index, part, part === "C_Region_ID" && country?.regionName ? country.regionName : t(NAMES[part]),
                                 DISPLAY_TYPE.string)}>
                    {editor(part, index === 0)}
                </DialogField>)}
            {(model.mapUrl || model.routeUrl) && <div className={KEY + "-links"}>
                {model.mapUrl && <IButton onClick={() => window.open(model.mapUrl, "_blank", "noopener")}>{t("Map")}</IButton>}
                {model.routeUrl && <IButton onClick={() => window.open(model.routeUrl, "_blank", "noopener")}>{t("Route")}</IButton>}
            </div>}
        </FieldDialog>
    );
}

const LocationDialog = (props: LocationDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLocationDialog}
        props={props}
    />
}

LocationDialog.key = KEY;
LocationDialog.Default = DefaultLocationDialog;

export default LocationDialog;

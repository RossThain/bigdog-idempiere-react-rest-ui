import {createRecord, queryAllModels, queryModel, updateRecord, type ModelValues} from "./models";
import {getSysConfigValue} from "./sysConfig";
import {lookupId, NO_RECORD} from "./raw";
import type {ModelRecord} from "./types";

export interface Country {
    id: number;
    name: string;
    code: string;
    hasRegion: boolean;
    // What it calls a region: State, Bundesland...
    regionName: string;
    // Which parts of an address are asked for, in order, and how they are shown: "@C@, @R@ @P@".
    captureSequence: string;
    displaySequence: string;
    // How its own people write it, when that differs.
    displaySequenceLocal: string;
    linesReversed: boolean;
}

export interface Region {
    id: number;
    name: string;
}

export const ADDRESS_TEXTS = ["Address1", "Address2", "Address3", "Address4", "Address5", "Comments", "City", "Postal", "Postal_Add"] as const;

export type AddressText = typeof ADDRESS_TEXTS[number];

// An address (C_Location).
export interface Address {
    // 0 for a new one.
    id: number;
    countryId: number;
    // 0 for none.
    regionId: number;
    texts: Record<AddressText, string>;
}

const textOf = (record: ModelRecord, column: string) => String(record.values[column] ?? "");

export const getCountries = async (authToken: string): Promise<Country[]> =>
    (await queryAllModels(authToken, "c_country", { orderBy: ["Name"], select: ["Name", "CountryCode", "HasRegion", "RegionName",
        "CaptureSequence", "DisplaySequence", "DisplaySequenceLocal", "IsAddressLinesReverse"] }))
        .map((record) => ({
            id: record.id, name: textOf(record, "Name"), code: textOf(record, "CountryCode"),
            hasRegion: record.values.HasRegion === true, regionName: textOf(record, "RegionName"),
            captureSequence: textOf(record, "CaptureSequence"), displaySequence: textOf(record, "DisplaySequence"),
            displaySequenceLocal: textOf(record, "DisplaySequenceLocal"), linesReversed: record.values.IsAddressLinesReverse === true,
        }));

// The country of the client's language, which a new address starts in, as `MCountry.getDefault`.
export const getDefaultCountryCode = async (authToken: string, clientId: number): Promise<string> => {
    const client = await queryModel(authToken, "ad_client", { select: ["AD_Language"], filter: [`AD_Client_ID eq ${clientId}`], top: 1 });
    const chosen = client.records[0]?.values.AD_Language;
    const code = typeof chosen === "object" && chosen !== null ? chosen.id : chosen;
    if(!code) return "US";
    const language = await queryModel(authToken, "ad_language", { select: ["CountryCode"], filter: [`AD_Language eq '${code}'`], top: 1 });
    return String(language.records[0]?.values.CountryCode ?? "US");
}

export const getRegions = async (authToken: string, countryId: number): Promise<Region[]> =>
    (await queryAllModels(authToken, "c_region", { select: ["Name"], orderBy: ["Name"], filter: [`C_Country_ID eq ${countryId} and IsActive eq true`] }))
        .map((record) => ({ id: record.id, name: textOf(record, "Name") }));

// The names of the cities that start with the text, the first few.
export const getCities = async (authToken: string, countryId: number, regionId: number, text: string): Promise<string[]> => {
    const typed = text.trim().toLowerCase().replaceAll("'", "_");
    if(typed === "") return [];
    const { records } = await queryModel(authToken, "c_city", { select: ["Name"], orderBy: ["Name"], top: 7,
        filter: [`C_Country_ID eq ${countryId}` + (regionId > 0 ? ` and C_Region_ID eq ${regionId}` : "") + ` and startswith(tolower(Name),'${typed}')`] });
    return [...new Set(records.map((record) => textOf(record, "Name")))];
}

export const getAddress = async (authToken: string, id: number): Promise<Address | undefined> => {
    const { records } = await queryModel(authToken, "c_location", { filter: [`C_Location_ID eq ${id}`], top: 1,
        select: [...ADDRESS_TEXTS, "C_Country_ID", "C_Region_ID"] });
    const record = records[0];
    return record && {
        id: record.id, countryId: lookupId(record.values.C_Country_ID) ?? 0, regionId: lookupId(record.values.C_Region_ID) ?? 0,
        texts: Object.fromEntries(ADDRESS_TEXTS.map((column) => [column, textOf(record, column)])) as Record<AddressText, string>,
    };
}

// Saves an address, and gives its id. The server finds the city's record from its name.
export const saveAddress = async (authToken: string, address: Address): Promise<number> => {
    const values: ModelValues = { C_Country_ID: address.countryId, C_Region_ID: address.regionId || NO_RECORD, C_City_ID: NO_RECORD };
    for(const column of ADDRESS_TEXTS) values[column] = address.texts[column].trim() || null;
    if(address.id === 0) return createRecord(authToken, "c_location", values);
    await updateRecord(authToken, "c_location", address.id, values);
    return address.id;
}

// The map site's address, up to where the address to show goes, and for a route from the organization;
// undefined where the system has none.
export interface MapLinks {
    map?: string;
    route?: string;
}

export const getMapLinks = async (authToken: string): Promise<MapLinks> => {
    const [ map, route, from, to ] = await Promise.all(["LOCATION_MAPS_URL_PREFIX", "LOCATION_MAPS_ROUTE_PREFIX",
        "LOCATION_MAPS_SOURCE_ADDRESS", "LOCATION_MAPS_DESTINATION_ADDRESS"].map((name) => getSysConfigValue(authToken, name)));
    return { map, route: route && `${route}${from ?? ""}{from}${to ?? ""}` };
}

export const getOrganizationAddress = async (authToken: string, organizationId: number): Promise<Address | undefined> => {
    const { records } = await queryModel(authToken, "ad_orginfo", { select: ["C_Location_ID"], filter: [`AD_Org_ID eq ${organizationId}`], top: 1 });
    const id = lookupId(records[0]?.values.C_Location_ID);
    return id ? getAddress(authToken, id) : undefined;
}

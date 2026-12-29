// An address as its country asks for it and writes it, as ZK's WLocationDialog and `MLocation.toString`
// do. Plain TypeScript.

import type {Address, AddressText, Country} from "../../rest/locations";

export type AddressPart = AddressText | "C_Region_ID" | "C_Country_ID";

const PARTS: Record<string, AddressPart> = {
    CO: "C_Country_ID", A1: "Address1", A2: "Address2", A3: "Address3", A4: "Address4", A5: "Address5", Com: "Comments",
    C: "City", P: "Postal", A: "Postal_Add", R: "C_Region_ID",
};

export interface AskedPart {
    part: AddressPart;
    mandatory: boolean;
}

// What to ask for, in order: a part between @s, mandatory with a "!" after it. A country with no
// sequence asks for the usual parts.
export const askedParts = (country: Pick<Country, "captureSequence" | "hasRegion">): AskedPart[] => {
    const sequence = country.captureSequence || "@CO@ @A1@ @A2@ @A3@ @A4@ @C@ @R@ @P@ @A@";
    const asked = [...sequence.matchAll(/@([A-Za-z0-9]+)(!?)@/g)]
        .filter(([, token]) => token in PARTS)
        .map(([, token, mark]) => ({ part: PARTS[token], mandatory: mark === "!" }))
        .filter(({ part }) => part !== "C_Region_ID" || country.hasRegion);
    // The country can always be changed.
    return asked.some(({ part }) => part === "C_Country_ID") ? asked : [...asked, { part: "C_Country_ID", mandatory: false }];
}

const cityLine = (address: Address, country: Country, regionName: string, local: boolean): string => {
    const sequence = local && country.displaySequenceLocal ? country.displaySequenceLocal : country.displaySequence;
    const { City, Postal, Postal_Add } = address.texts;
    const values: Record<string, string> = { C: City, R: regionName, P: Postal, A: Postal_Add && `-${Postal_Add}` };
    const line = sequence.replace(/@([^@]*)@/g, (whole, token: string) => values[token] ?? whole).replaceAll("\\n", "\n");
    return line;
}

// `local`: it is in the client's own country.
export const addressText = (address: Address, country: Country, regionName: string, local: boolean): string => {
    const { Address1, Address2, Address3, Address4, Address5 } = address.texts;
    const lines = [Address1, Address2, Address3, Address4, Address5].filter((line) => line !== "");
    const city = cityLine(address, country, regionName, local);
    return (country.linesReversed ? [city, ...lines.reverse()] : [...lines, city]).join(", ");
}

// The address as a map site is asked for it.
export const mapQuery = (address: Address, country: Country | undefined, regionName: string): string => {
    const { Address1, Address2, Address3, Address4, City } = address.texts;
    return encodeURIComponent([Address1, Address2, Address3, Address4, City, regionName, country?.name ?? ""]
        .filter((part) => part !== "").join(", "));
}

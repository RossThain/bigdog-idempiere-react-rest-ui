import {describe, expect, it} from "vitest";
import type {Address, Country} from "../../rest/locations";
import {addressText, askedParts, mapQuery} from "./address";

const US: Country = { id: 100, name: "United States", code: "US", hasRegion: true, regionName: "State", linesReversed: false,
    captureSequence: "@A1@ @A2@ @A3@ @A4@ @C@, @R@ @P@ @CO@", displaySequence: "@C@, @R@ @P@", displaySequenceLocal: "" };
const FR: Country = { ...US, id: 102, name: "France", hasRegion: false, captureSequence: "@A1@! @C!@ F-@P@ @CO@",
    displaySequence: "F-@P@ @C@", displaySequenceLocal: "@P@ @C@" };
const address: Address = { id: 0, countryId: 100, regionId: 142, texts: { Address1: "1 Oak St", Address2: "Suite 2", Address3: "",
    Address4: "", Address5: "", Comments: "", City: "Portland", Postal: "97201", Postal_Add: "" } };

describe("askedParts", () => {
    it("asks for the country's parts in its order", () => {
        expect(askedParts(US).map(({ part }) => part))
            .toEqual(["Address1", "Address2", "Address3", "Address4", "City", "C_Region_ID", "Postal", "C_Country_ID"]);
    });

    it("marks mandatory parts, and leaves out a region the country hasn't got", () => {
        expect(askedParts(FR).filter(({ mandatory }) => mandatory).map(({ part }) => part)).toEqual(["City"]);
        expect(askedParts({ ...US, hasRegion: false }).some(({ part }) => part === "C_Region_ID")).toBe(false);
    });

    it("always asks for the country", () => {
        expect(askedParts({ captureSequence: "@A1@", hasRegion: false }).map(({ part }) => part)).toEqual(["Address1", "C_Country_ID"]);
    });
});

describe("addressText", () => {
    it("writes an address as its country does", () => {
        expect(addressText(address, US, "OR", true)).toBe("1 Oak St, Suite 2, Portland, OR 97201");
        expect(addressText(address, FR, "", false)).toBe("1 Oak St, Suite 2, F-97201 Portland");
        expect(addressText(address, FR, "", true)).toBe("1 Oak St, Suite 2, 97201 Portland");
        expect(addressText(address, { ...US, linesReversed: true }, "OR", false)).toBe("Portland, OR 97201, Suite 2, 1 Oak St");
    });
});

describe("mapQuery", () => {
    it("leaves out what is empty", () => {
        expect(decodeURIComponent(mapQuery(address, US, "OR"))).toBe("1 Oak St, Suite 2, Portland, OR, United States");
    });
});

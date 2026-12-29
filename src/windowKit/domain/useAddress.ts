import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {contextNumber, CTX} from "../../env/context";
import {ADDRESS_TEXTS, getAddress, getCities, getCountries, getDefaultCountryCode, getMapLinks, getOrganizationAddress, getRegions,
    saveAddress, type Address, type AddressText, type Country, type MapLinks, type Region} from "../../rest/locations";
import type {Lookup} from "../../rest/types";
import {addressText, mapQuery} from "./address";

const NEW: Address = { id: 0, countryId: 0, regionId: 0,
    texts: Object.fromEntries(ADDRESS_TEXTS.map((column) => [column, ""])) as Record<AddressText, string> };

interface Loaded {
    countries: Country[];
    defaultCode: string;
    // The address as it was opened.
    address: Address;
    links: MapLinks;
    organization?: Address;
}

// The address dialog's state: an address, 0 for a new one in the client's country, and saving it.
const useAddress = (addressId: number) => {
    const [ loaded, setLoaded ] = useState<Loaded>();
    const [ address, setAddress ] = useState<Address>(NEW);
    const [ regions, setRegions ] = useState<{ countryId: number; list: Region[] }>();
    const [ cities, setCities ] = useState<string[]>([]);
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();

    useEffect(() => {
        let cancelled = false;
        const { context } = useEnv.getState();
        const organizationId = contextNumber(context, CTX.organizationId) ?? 0;
        runEnvRequest(async (authToken): Promise<Loaded> => {
            const [ countries, defaultCode, existing, links, organization ] = await Promise.all([
                getCountries(authToken),
                getDefaultCountryCode(authToken, contextNumber(context, CTX.clientId) ?? 0),
                addressId > 0 ? getAddress(authToken, addressId) : undefined,
                getMapLinks(authToken).catch((): MapLinks => ({})),
                organizationId > 0 ? getOrganizationAddress(authToken, organizationId).catch(() => undefined) : undefined,
            ]);
            if(addressId > 0 && !existing) throw new Error("The address could not be read");
            const country = countries.find(({ code }) => code === defaultCode);
            return { countries, defaultCode, address: existing ?? { ...NEW, countryId: country?.id ?? 0 }, links, organization };
        }).then((read) => {
            if(cancelled) return;
            setLoaded(read);
            setAddress(read.address);
        }).catch((e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); });
        return () => { cancelled = true; };
    }, [addressId]);

    const { countryId, regionId } = address;
    const country = loaded?.countries.find(({ id }) => id === countryId);
    const hasRegion = country?.hasRegion ?? false;
    useEffect(() => {
        if(!hasRegion) return;
        let cancelled = false;
        runEnvRequest((authToken) => getRegions(authToken, countryId))
            .then((list) => { if(!cancelled) setRegions({ countryId, list }); })
            .catch((e: unknown) => { if(!cancelled) setError(idempiere.restError(e).message); });
        return () => { cancelled = true; };
    }, [countryId, hasRegion]);

    const city = address.texts.City;
    useEffect(() => {
        let cancelled = false;
        // Once typing pauses.
        const timer = setTimeout(() => {
            runEnvRequest((authToken) => getCities(authToken, countryId, regionId, city))
                .then((found) => { if(!cancelled) setCities(found); }).catch(() => undefined);
        }, 200);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [countryId, regionId, city]);

    const regionList = hasRegion && regions?.countryId === countryId ? regions.list : [];
    const regionName = regionList.find(({ id }) => id === regionId)?.name ?? "";
    const query = mapQuery(address, country, regionName);
    const from = loaded?.organization;
    const opened = loaded?.address;
    return {
        address, country, countries: loaded?.countries ?? [], regions: regionList, cities, busy, error,
        // The server names a business partner's address after its city.
        renames: address.texts.City !== opened?.texts.City,
        mapUrl: loaded?.links.map && loaded.links.map + query,
        routeUrl: from && loaded?.links.route?.replace("{from}",
            mapQuery(from, loaded.countries.find(({ id }) => id === from.countryId), "")).concat(query),
        setText: (part: AddressText, text: string) => setAddress((now) => ({ ...now, texts: { ...now.texts, [part]: text } })),
        setCountry: (id: number) => setAddress((now) => ({ ...now, countryId: id, regionId: 0, texts: { ...now.texts, City: "" } })),
        setRegion: (id: number) => setAddress((now) => ({ ...now, regionId: id, texts: { ...now.texts, City: "" } })),
        // Undefined when it was refused, with the error shown.
        save: async (): Promise<Lookup | undefined> => {
            if(!country) return undefined;
            setBusy(true);
            setError(undefined);
            try {
                const id = await runEnvRequest((authToken) => saveAddress(authToken, address));
                return { id, identifier: addressText(address, country, regionName, country.code === loaded?.defaultCode) };
            } catch(e) {
                setError(idempiere.restError(e).message);
                return undefined;
            } finally {
                setBusy(false);
            }
        },
    };
}

export default useAddress;

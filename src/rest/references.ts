import {HttpClient, iRestConfig} from "idempiere-rest-client";

// A list reference's values (`GET /reference/{id}`): what a list field may hold.
export interface ListValue {
    value: string;
    name: string;
}

interface RawReference {
    reflist?: { value?: string; name?: string }[];
}

export const getListValues = async (authToken: string, referenceId: number): Promise<ListValue[]> => {
    const { data } = await HttpClient.get<RawReference>(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/reference/${referenceId}`, {
        headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
    });
    return toListValues(data);
}

export const toListValues = (raw: RawReference): ListValue[] =>
    (raw.reflist ?? []).map((item) => ({ value: String(item.value ?? ""), name: String(item.name ?? "") }));

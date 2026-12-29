import idempiere from "idempiere-rest-client";

export const setUpRest = (hostUrl: string) => {
    idempiere.setHttpClient(idempiere.getFetchClient());
    idempiere.setHostUrl(hostUrl);
}

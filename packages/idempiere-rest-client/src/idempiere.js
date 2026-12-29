import iCondition from "./api/iCondition.js";
import {iRestConfig} from "./config/iRestConfig.js";
import HttpClient from "./connect/httpClient.js";
import iRest from "./api/iRest.js";
import getAxiosClient from "./connect/axiosClientBuilder.js";
import getFetchClient from "./connect/fetchClientBuilder.js";
import getNativeClient from "./connect/nativeClientBuilder.js";
import restError from "./request/restError.js";
import runAuthRequest from "./request/runAuthRequest.js";

const setHostUrl = (hostUrl) => {
    iRestConfig.HOST_URL = hostUrl;
}

const setHttpClient = (client) => {
    HttpClient.setClient(client);
}

const idempiere = {
    ...iRest,
    condition: iCondition,
    setHostUrl,
    setHttpClient,
    getAxiosClient,
    getFetchClient,
    getNativeClient,
    restError,
    runAuthRequest,
};

export {
    iCondition,
    iRestConfig,
    HttpClient,
    getAxiosClient,
    getFetchClient,
    getNativeClient,
    restError,
    runAuthRequest,
};

export default idempiere;

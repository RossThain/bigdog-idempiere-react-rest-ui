import {iRestConfig} from "../config/iRestConfig.js";
import HttpClient from "../connect/httpClient.js";

export const batchRef = (alias, jsonPath = "$.id") => "@" + alias + jsonPath + "@";

const iRestBatch = () => {

    const setUp = {
        hostUrl: iRestConfig.HOST_URL,
        requests: [],
        transaction: true,
    };

    const builder = {};

    builder.add = (...requests) => {
        setUp.requests.push(...requests);
        return builder;
    }

    builder.transaction = (transaction) => {
        setUp.transaction = transaction;
        return builder;
    }

    builder.authToken = (token) => {
        setUp.authToken = token;
        return builder;
    }

    builder.hostUrl = (hostUrl) => {
        setUp.hostUrl = hostUrl;
        return builder;
    }

    builder.getUrl = () => {
        const host = setUp.hostUrl ? setUp.hostUrl : "";
        const query = setUp.transaction ? "" : "?transaction=false";
        return host + iRestConfig.API_BASE + iRestConfig.API_BATCH + query;
    }

    builder.getRequests = () => setUp.requests;

    const getOptions = (options) => {
        const headers = options?.headers || {};
        const other = options || {};

        return {
            ...other,
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Authorization": "Bearer " + setUp.authToken,
                ...headers,
            }
        }
    }

    builder.run = async (options) => {
        if(!setUp.hostUrl) {
            throw new Error("No host url set in rest batch");
        }
        return HttpClient.post(builder.getUrl(), setUp.requests, getOptions(options));
    }

    return builder;
}

export default iRestBatch;

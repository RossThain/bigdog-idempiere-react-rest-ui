import {iRestConfig} from "../config/iRestConfig.js";
import HttpClient from "../connect/httpClient.js";

/**
 * GET /api/v1/reference/{id} — an AD_Reference addressed by id, uuid or name.
 *
 * A list reference answers with `reflist: [{ value, name }]`, a table reference with
 * `reftable: [ ... ]`. Names come back in the login language.
 */
const iRestReference = (reference) => {

    const setUp = {
        hostUrl: iRestConfig.HOST_URL,
        reference,
    };

    const builder = {};

    builder.reference = (ref) => {
        setUp.reference = ref;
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

    ///============ REQUEST ============///

    const checkHost = (call) => {
        if(!setUp.hostUrl) {
            console.error("No host url set in rest reference",call);
            throw new Error("No host url set in rest reference" + call);
        }
    }

    const checkReference = (call) => {
        if(!setUp.reference) {
            console.error("No reference set in rest reference",call);
            throw new Error("No reference set in rest reference" + call);
        }
    }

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

    builder.getUrl = () => {
        const host = setUp.hostUrl ? setUp.hostUrl : "";
        const reference = setUp.reference == null ? "" : encodeURIComponent(setUp.reference);
        return host + iRestConfig.API_BASE + iRestConfig.API_REFERENCE + "/" + reference;
    }

    builder.get = async (options) => {
        checkHost("get");
        checkReference("get");
        return HttpClient.get(builder.getUrl(), getOptions(options));
    }

    return builder;
}

export default iRestReference;

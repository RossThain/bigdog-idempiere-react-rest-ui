import {iRestConfig} from "../config/iRestConfig.js";
import HttpClient from "../connect/httpClient.js";

const iRestProcess = (processName) => {
    const { HOST_URL, API_PROCESS, API_BASE } = iRestConfig;

    const params = {};
    const setUp = {
        hostUrl: HOST_URL,
        processName: processName?.toLowerCase()
    };

    const builder = {};

    builder.param = (name, value) => {
        params[name] = value;
        return builder;
    }

    builder.paramObject = (name, object) => {
        return builder.param(name, JSON.stringify(object));
    }

    builder.getUrl = (hostUrl) => {
        if(hostUrl) builder.hostUrl(hostUrl);
        return (setUp.hostUrl ? setUp.hostUrl : "") + API_BASE + API_PROCESS + "/" + setUp.processName;
    }

    builder.buildRequestBody = () => {
        return params;
    }

    builder.authToken = (token) => {
        setUp.authToken = token;
        return builder;
    }

    builder.hostUrl = (hostUrl) => {
        setUp.hostUrl = hostUrl;
        return builder;
    }

    builder.hostURL = builder.hostUrl;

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
        return HttpClient.post(
            builder.getUrl(),
            builder.buildRequestBody(), 
            getOptions(options)
        );
    }

    const jobsUrl = () => (setUp.hostUrl ? setUp.hostUrl : "") + API_BASE + API_PROCESS + "/jobs";

    // Starts the process as a background job; the answer is the job ({ id, processing, ... })
    // and the process's own result is left on its AD_PInstance
    builder.runJob = async (options) => {
        return HttpClient.post(
            jobsUrl() + "/" + setUp.processName,
            builder.buildRequestBody(),
            getOptions(options)
        );
    }

    // A job by its AD_PInstance_ID, while it runs and after
    builder.getJob = async (id, options) => {
        return HttpClient.get(jobsUrl() + "/" + id, getOptions(options));
    }

    builder.runEx = async (options) => {
        const res = await builder.run(options);
        if(res?.data?.isError) {
            throw new Error(res.data.summary)
        }
        return res;
    }


    return builder;
}

export default iRestProcess;

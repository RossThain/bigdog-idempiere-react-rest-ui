const isBinaryBody = (data) => {
    return data instanceof ArrayBuffer || ArrayBuffer.isView(data);
}

const getBody = (data) => {
    if(data === undefined) return undefined;
    if(isBinaryBody(data) || typeof data === "string") return data;
    return JSON.stringify(data);
}

const headersObject = (headers) => Object.fromEntries(headers.entries());

// Matches what axios gives back, so callers and restError read every client the same way
const readData = async (response, responseType) => {
    if(responseType === "arraybuffer") return response.arrayBuffer();
    const text = await response.text();
    if(responseType === "text" || text === "") return text;
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

const buildError = (message, method, url, response) => {
    const error = new Error(message);
    error.config = { method, url };
    error.request = { method, url };
    if(response) {
        error.status = response.status;
        error.response = response;
    }
    return error;
}

/**
 * HTTP client over the fetch API for Node 20+. Takes `signal` and `timeout` (ms) in a request's
 * options; a non-2xx answer throws an error carrying `response.status` and `response.data`.
 */
const getFetchClient = (fetchImpl = globalThis.fetch, { timeout: defaultTimeout } = {}) => {

    const request = async (method, url, data, options = {}) => {
        const timeout = options.timeout ?? defaultTimeout;
        const signals = [options.signal, timeout ? AbortSignal.timeout(timeout) : null].filter(Boolean);

        let raw;
        try {
            raw = await fetchImpl(url, {
                method,
                headers: options.headers,
                body: getBody(data),
                signal: signals.length ? AbortSignal.any(signals) : undefined,
            });
        } catch (e) {
            if(e.name === "AbortError" || e.name === "TimeoutError") throw e;
            const reason = e.cause?.code || e.cause?.message || e.message;
            throw buildError(`${method} ${url} got no answer: ${reason}`, method, url);
        }

        const response = {
            status: raw.status,
            data: await readData(raw, options.responseType),
            headers: headersObject(raw.headers),
        };

        if(raw.status < 200 || raw.status >= 300) {
            throw buildError("Request failed with status code " + raw.status, method, url, response);
        }

        return response;
    }

    return {
        get: (url, options) => request("GET", url, undefined, options),
        put: (url, body, options) => request("PUT", url, body, options),
        post: (url, body, options) => request("POST", url, body, options),
        delete: (url, options) => request("DELETE", url, undefined, options),
    }
}

export default getFetchClient;

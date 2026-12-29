const isBinaryBody = (data) => {
    return data instanceof ArrayBuffer || ArrayBuffer.isView(data);
}

const isJsonBody = (data) => {
    return data !== null && typeof data === "object" && !isBinaryBody(data);
}

// On device CapacitorHttp only carries strings, so bytes travel as base64 with dataType "file"
const toBase64 = (data) => {
    const bytes = ArrayBuffer.isView(data)
        ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
        : new Uint8Array(data);
    let binary = "";
    for(let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

const getBody = (data) => {
    if(data === undefined) return {};
    if(isBinaryBody(data)) return { data: toBase64(data), dataType: "file" };
    return { data };
}

const getHeaders = (options, data) => {
    const headers = {
        ...(options?.headers ?? {}),
    };

    const hasContentType = Object.keys(headers)
        .some((k) => k.toLowerCase() === "content-type");

    if(!hasContentType && isJsonBody(data)) {
        headers["Content-Type"] = "application/json";
    }

    return headers;
}

const buildError = (response, method, url) => {
    const error = new Error("Request failed with status code " + response.status);
    error.status = response.status;
    error.config = { method, url };
    error.response = {
        status: response.status,
        data: response.data,
        headers: response.headers,
    };
    return error;
}

const getNativeClient = (CapacitorHttp) => {

    const request = async (method, url, data, options) => {
        const response = await CapacitorHttp.request({
            method,
            url,
            headers: getHeaders(options, data),
            ...getBody(data),
            ...(options?.responseType ? { responseType: options.responseType } : {}),
        });

        if(response.status < 200 || response.status >= 300) {
            throw buildError(response, method, url);
        }

        return response;
    }

    const get = async (url, options) => {
        return await request("GET", url, undefined, options);
    }
    const put = async (url, body, options) => {
        return await request("PUT", url, body, options);
    }
    const post = async (url, body, options) => {
        return await request("POST", url, body, options);
    }
    const deleteIt = async (url, options) => {
        return await request("DELETE", url, undefined, options);
    }

    return {
        get,
        put,
        post,
        delete: deleteIt,
    }
}

export default getNativeClient;

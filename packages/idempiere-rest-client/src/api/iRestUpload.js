import {iRestConfig} from "../config/iRestConfig.js";
import HttpClient from "../connect/httpClient.js";

const DEFAULT_EXPIRES_IN_SECONDS = 24 * 60 * 60;

// axios sends a typed array's whole underlying buffer, not just the view
const exactBuffer = (bytes) => ArrayBuffer.isView(bytes)
    ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    : bytes;

const iRestUpload = (uploadId) => {

    const setUp = {
        hostUrl: iRestConfig.HOST_URL,
        uploadId,
    };

    const builder = {};

    builder.id = (id) => {
        setUp.uploadId = id;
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
            console.error("No host url set in rest upload",call);
            throw new Error("No host url set in rest upload" + call);
        }
    }

    const checkID = (call) => {
        if(!setUp.uploadId) {
            console.error("No upload id set in rest upload",call);
            throw new Error("No upload id set in rest upload" + call);
        }
    }

    const getOptions = (options, headers = {}) => {
        const other = options || {};

        return {
            ...other,
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Authorization": "Bearer " + setUp.authToken,
                ...headers,
                ...(options?.headers || {}),
            }
        }
    }

    builder.getUrl = (subPath) => {
        const host = setUp.hostUrl ? setUp.hostUrl : "";
        const id = setUp.uploadId ? ("/" + encodeURIComponent(setUp.uploadId)) : "";
        const path = subPath ? ("/" + subPath) : "";
        return host + iRestConfig.API_BASE + iRestConfig.API_UPLOAD + id + path;
    }

    builder.initiate = async (request, options) => {
        checkHost("initiate");
        return HttpClient.post(
            builder.getUrl(),
            { expiresInSeconds: DEFAULT_EXPIRES_IN_SECONDS, ...request },
            getOptions(options)
        );
    }

    builder.putChunk = async (chunkOrder, totalChunks, bytes, sha256, options) => {
        checkHost("putChunk");
        checkID("putChunk");
        return HttpClient.put(
            builder.getUrl("chunks/" + chunkOrder),
            exactBuffer(bytes),
            getOptions(options, {
                "Content-Type": "application/octet-stream",
                "X-Total-Chunks": String(totalChunks),
                ...(sha256 ? { "X-Content-SHA256": sha256 } : {}),
            })
        );
    }

    builder.status = async (options) => {
        checkHost("status");
        checkID("status");
        return HttpClient.get(builder.getUrl(), getOptions(options));
    }

    builder.cancel = async (options) => {
        checkHost("cancel");
        checkID("cancel");
        return HttpClient.delete(builder.getUrl(), getOptions(options));
    }

    // The endpoint does not produce application/json, so an Accept of it is refused with a 406
    builder.file = async (options) => {
        checkHost("file");
        checkID("file");
        return HttpClient.get(
            builder.getUrl("file?json=Y"),
            getOptions({ responseType: "json", ...options }, { "Accept": "*/*" })
        );
    }

    builder.pending = async (options) => {
        checkHost("pending");
        return HttpClient.get(builder.getUrl(), getOptions(options));
    }

    builder.copy = async (request, options) => {
        checkHost("copy");
        checkID("copy");
        return HttpClient.post(builder.getUrl("copy"), request, getOptions(options));
    }

    return builder;
}

export default iRestUpload;

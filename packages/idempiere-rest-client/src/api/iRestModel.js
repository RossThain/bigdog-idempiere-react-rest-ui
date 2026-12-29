import {iRestConfig} from "../config/iRestConfig.js";
import HttpClient from "../connect/httpClient.js";
import iCondition from "./iCondition.js";

const iRestModel = (tableName, isExpansion) => {

    const setUp = {
        hostUrl: iRestConfig.HOST_URL,
        tableName,
        isExpansion,
        select: [],
        filter: [],
        expand: [],
        orderBy: []
    };

    const builder = {};

    builder.id = (id) => {
        setUp.id = id;
        return builder;
    }

    builder.tableName = (name) => {
        setUp.tableName = name;
        return builder;
    }

    builder.subPath = (subPath) => {
        setUp.subPath = subPath;
        return builder;
    }

    builder.select = (...select) => {
        setUp.select.push(...select);
        return builder;
    }

    builder.filter = (...filter) => {
        setUp.filter.push(...filter);
        return builder;
    }

    builder.expand = (...expand) => {
        setUp.expand.push(...expand);
        return builder;
    }

    builder.top = (top) => {
        setUp.top = top;
        return builder;
    }

    builder.skip = (skip) => {
        setUp.skip = skip;
        return builder;
    }

    builder.orderBy = (...order) => {
        setUp.orderBy.push(...order);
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

    builder.alias = (alias) => {
        setUp.alias = alias;
        return builder;
    }

    builder.data = (data) => {
        setUp.data = data;
        return builder;
    }

    ///============ REQUEST ============///

    const checkHost = (call) => {
        if(!setUp.hostUrl) {
            console.error("No host url set in rest model",call);
            throw new Error("No host url set in rest model" + call);
        }
    }

    const checkID = (call) => {
        if(!setUp.id) {
            console.error("No id set in rest model",call);
            throw new Error("No id set in rest model" + call);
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
        if(isExpansion) {
            return createUrl(setUp, isExpansion);
        } else {
            const host = setUp.hostUrl ? setUp.hostUrl : "";
            return host + createUrl(setUp, isExpansion);
        }
    }

    builder.get = async (options) => {
        checkHost("get");
        return HttpClient.get(builder.getUrl(), getOptions(options));
    }

    // Pages with $skip until row-count is reached, so it needs an orderBy for a stable order
    builder.getAll = async (pageSize, options) => {
        if (setUp.orderBy.length === 0) throw new Error("getAll needs an orderBy on " + setUp.tableName);
        builder.top(pageSize);
        const records = [];
        let rowCount;
        do {
            const res = await builder.skip(records.length).get(options);
            const page = res.data.records ?? [];
            rowCount = res.data["row-count"] ?? page.length;
            if (page.length === 0) break;
            records.push(...page);
        } while (records.length < rowCount);
        return records;
    }

    builder.post = async (data, options) => {
        checkHost("post");
        return HttpClient.post(builder.getUrl(), data, getOptions(options));
    }

    builder.put = async (data, options) => {
        checkHost("put");
        checkID("put");
        return HttpClient.put(builder.getUrl(), data, getOptions(options));
    }

    builder.postData = (options) => builder.post(setUp.data, options);

    builder.putData = (options) => builder.put(setUp.data, options);

    builder.delete = async (options) => {
        checkHost("delete");
        checkID("delete");
        return HttpClient.delete(builder.getUrl(), getOptions(options));
    }

    const batchRequest = (method, body) => ({
        method,
        path: createUrl(setUp, false).replace(/^\/api\//, ""),
        ...(body === undefined ? {} : { body }),
        ...(setUp.alias ? { responseAlias: setUp.alias } : {}),
    });

    builder.batchPost = (data) => batchRequest("POST", data);

    builder.batchPut = (data) => {
        checkID("batchPut");
        return batchRequest("PUT", data);
    }

    builder.batchPostData = () => builder.batchPost(setUp.data);

    builder.batchPutData = () => builder.batchPut(setUp.data);

    builder.batchDelete = () => {
        checkID("batchDelete");
        return batchRequest("DELETE");
    }

    return builder;
}

const createUrl = (setUp, isExpansion) => {
    // An expansion is encoded once, as part of its parent's $expand value. Batch paths need it
    // too: the server builds each entry with URI.create, which refuses a space.
    const encode = !isExpansion;
    const baseUrl = isExpansion ? "" : (iRestConfig.API_BASE + iRestConfig.API_MODEL);
    const model = (isExpansion ? "" : "/") + setUp.tableName;
    const id = setUp.id ? ("/" + setUp.id) : "";
    const subPath = setUp.subPath ? ("/" + setUp.subPath) : "";

    const queryString = [
        query("select", setUp.select, ",", encode),
        query("filter", setUp.filter.map(f => iCondition.encapsulate(f)), " AND ", encode),
        query("expand", setUp.expand.map(e =>
            (typeof e === "string") ? e : e.getUrl()
        ), ",", encode),
        query("orderby", setUp.orderBy, ",", encode),
        query("top", setUp.top ? [setUp.top] : [], ",", encode),
        query("skip", setUp.skip ? [setUp.skip] : [], ",", encode),
    ].filter(q => !(q == null || q === ""))
        .join(isExpansion ? " ; " : "&");

    if(isExpansion) {
        const encapsulatedQuery = queryString ? "(" + queryString + ")" : "";
        return model + encapsulatedQuery;
    } else {
        // A record fetched by id still takes query operators — $select and $expand
        return baseUrl + model + id + subPath + (queryString ? '?' + queryString : '');
    }

}

const query = (type, vals, joinSeparator, encode) => {
    if(!vals || vals.length === 0) return null;
    const value = vals.join(joinSeparator);
    return `$${type}=${encode ? encodeURIComponent(value) : value}`;
}

export default iRestModel;

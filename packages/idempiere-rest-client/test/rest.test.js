import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import iRestBatch, { batchRef } from "../src/api/iRestBatch.js";
import iRestModel from "../src/api/iRestModel.js";
import iRestUpload from "../src/api/iRestUpload.js";
import iRestAuth from "../src/api/iRestAuth.js";
import iCondition from "../src/api/iCondition.js";
import HttpClient from "../src/connect/httpClient.js";
import getFetchClient from "../src/connect/fetchClientBuilder.js";
import restError from "../src/request/restError.js";
import getNativeClient from "../src/connect/nativeClientBuilder.js";
import runAuthRequest from "../src/request/runAuthRequest.js";
import idempiere from "../src/idempiere.js";

const HOST = "https://erp.test";

// Records every call so a test can read back the URL, body and options
const calls = { get: [], put: [], post: [], delete: [] };
const recordingClient = Object.fromEntries(Object.keys(calls).map((method) => [
    method, async (...args) => {
        calls[method].push(args);
        return { status: 200, data: {} };
    },
]));

beforeEach(() => {
    for (const list of Object.values(calls)) list.length = 0;
    HttpClient.setClient(recordingClient);
});

describe("iCondition", () => {
    test("and, or and not use the words the server's filter parser knows", () => {
        assert.equal(iCondition.and("a eq 1", "b eq 2"), "a eq 1 and b eq 2");
        assert.equal(iCondition.or("a eq 1", "b eq 2"), "a eq 1 or b eq 2");
        assert.equal(iCondition.not(iCondition.contains("Name", "'x'")), "not contains(Name,'x')");
    });

    test("literal quotes a value", () => {
        assert.equal(iCondition.literal("ACME Ltd"), "'ACME Ltd'");
        assert.equal(iCondition.literal(42), "'42'");
        assert.equal(iCondition.literal("Box (12)"), "'Box (12)'");
    });

    test("literal refuses what the server cannot parse rather than altering it", () => {
        assert.throws(() => iCondition.literal("O'Brien"), /quote/);
        assert.throws(() => iCondition.literal("12)"), /unbalanced/);
        assert.throws(() => iCondition.literal(")("), /unbalanced/);
        assert.throws(() => iCondition.literal(null), /IS NULL/);
    });

    test("inChunks keeps every value, in order, with each chunk under the length limit", () => {
        const values = Array.from({ length: 500 }, (_, i) => iCondition.literal(`code-${i}`));
        const chunks = iCondition.inChunks("Value", values, { maxLength: 1000 });

        assert.ok(chunks.length > 1);
        for (const chunk of chunks) assert.ok(encodeURIComponent(chunk).length <= 1000);
        const back = chunks.flatMap((chunk) => chunk.slice(1, -1).split(" OR ").map((part) => part.replace("Value eq ", "")));
        assert.deepEqual(back, values);
    });

    test("inChunks gives one chunk for a short list and none for an empty one", () => {
        assert.deepEqual(iCondition.inChunks("id", [1, 2]), ["(id eq 1 OR id eq 2)"]);
        assert.deepEqual(iCondition.inChunks("id", []), []);
        assert.throws(() => iCondition.inChunks("id", ["x".repeat(50)], { maxLength: 20 }), /too long/);
    });
});

describe("iRestModel", () => {
    test("encodes query values so data cannot break the query string", () => {
        const url = iRestModel("m_product")
            .hostUrl(HOST)
            .select("Value", "Name")
            .filter(iCondition.eq("Value", iCondition.literal("A&B #1+2 50%")))
            .top(10)
            .getUrl();

        assert.equal(url.split("?")[0], HOST + "/api/v1/models/m_product");
        const params = new URL(url).searchParams;
        assert.equal(params.get("$filter"), "(Value eq 'A&B #1+2 50%')");
        assert.equal(params.get("$select"), "Value,Name");
        assert.equal(params.get("$top"), "10");
        assert.ok(!url.includes(" "));
    });

    test("encodes an expansion once, inside the parent's $expand", () => {
        const url = iRestModel("c_order")
            .hostUrl(HOST)
            .expand(iRestModel("c_orderline", true).select("Line").filter(iCondition.eq("Line", 10)))
            .getUrl();

        assert.equal(new URL(url).searchParams.get("$expand"), "c_orderline($select=Line ; $filter=(Line eq 10))");
    });

    test("batch paths carry an encoded query", () => {
        const entry = iRestModel("m_product").filter(iCondition.eq("Value", "'a b'")).batchPost({});
        assert.equal(entry.path, "v1/models/m_product?$filter=" + encodeURIComponent("(Value eq 'a b')"));
    });
});


describe("iRestBatch", () => {
    const batch = () => iRestBatch().hostUrl(HOST).authToken("token");

    test("shapes model requests as batch entries with a path relative to the api root", () => {
        assert.deepEqual(iRestModel("m_movement").alias("move").batchPost({ MoveType: "T" }), {
            method: "POST",
            path: "v1/models/m_movement",
            body: { MoveType: "T" },
            responseAlias: "move",
        });
        assert.deepEqual(iRestModel("m_movement").id(5).batchPut({ "doc-action": "CO" }), {
            method: "PUT",
            path: "v1/models/m_movement/5",
            body: { "doc-action": "CO" },
        });
        assert.deepEqual(iRestModel("m_movementline").id(7).batchDelete(), {
            method: "DELETE",
            path: "v1/models/m_movementline/7",
        });
    });

    test("refuses a put or delete entry without an id", () => {
        assert.throws(() => iRestModel("m_movement").batchPut({}));
        assert.throws(() => iRestModel("m_movement").batchDelete());
    });

    test("references an earlier entry's response by alias", () => {
        assert.equal(batchRef("move"), "@move$.id@");
        assert.equal(batchRef("move", "$.DocumentNo"), "@move$.DocumentNo@");
    });

    test("posts every entry in one request, transactional unless told otherwise", async () => {
        const entry = iRestModel("m_movement").batchPost({});

        await batch().add(entry, entry).run();
        await batch().add(entry).transaction(false).run();

        const [url, body, options] = calls.post[0];
        assert.equal(url, HOST + "/api/v1/batch");
        assert.deepEqual(body, [entry, entry]);
        assert.equal(options.headers.Authorization, "Bearer token");
        assert.equal(calls.post[1][0], HOST + "/api/v1/batch?transaction=false");
    });

    test("reports the failed entry of a rejected batch", () => {
        const error = { response: { data: [
            { status: "Created", statusCode: 201, body: { id: 1 } },
            { status: "Bad Request", statusCode: 400, body: { title: "Invalid column", detail: "No column Foo" } },
        ] } };

        assert.deepEqual(restError(error), { title: "Invalid column", message: "No column Foo" });
    });
});


describe("iRestUpload", () => {
    const upload = (id) => iRestUpload(id).hostUrl(HOST).authToken("token");

    test("initiates a session with a default expiry the caller can override", async () => {
        await upload().initiate({ fileName: "a.png", fileSize: 3 });
        await upload().initiate({ fileName: "b.png", expiresInSeconds: 60 });

        assert.equal(calls.post[0][0], HOST + "/api/v1/uploads");
        assert.deepEqual(calls.post[0][1], { fileName: "a.png", fileSize: 3, expiresInSeconds: 86400 });
        assert.equal(calls.post[1][1].expiresInSeconds, 60);
    });

    test("puts a chunk as exactly the bytes of the view it is given", async () => {
        const whole = new Uint8Array([1, 2, 3, 4, 5]);

        await upload("abc").putChunk(2, 3, whole.subarray(1, 3), "hash");

        const [url, body, options] = calls.put[0];
        assert.equal(url, HOST + "/api/v1/uploads/abc/chunks/2");
        assert.deepEqual([...new Uint8Array(body)], [2, 3]);
        assert.equal(options.headers["Content-Type"], "application/octet-stream");
        assert.equal(options.headers["X-Total-Chunks"], "3");
        assert.equal(options.headers["X-Content-SHA256"], "hash");
        assert.equal(options.headers.Authorization, "Bearer token");
    });

    test("leaves the chunk hash header out when no hash is given", async () => {
        await upload("abc").putChunk(1, 1, new ArrayBuffer(1));
        assert.ok(!("X-Content-SHA256" in calls.put[0][2].headers));
    });

    test("fetches the file as base64 json without asking for application/json", async () => {
        await upload("abc").file();

        const [url, options] = calls.get[0];
        assert.equal(url, HOST + "/api/v1/uploads/abc/file?json=Y");
        assert.equal(options.headers.Accept, "*/*");
        assert.equal(options.responseType, "json");
    });

    test("addresses status, cancel, copy and pending", async () => {
        await upload("abc").status();
        await upload("abc").cancel();
        await upload("abc").copy({ copyLocation: "ATTACHMENT", tableName: "M_InOut", recordId: "5" });
        await upload().pending();

        assert.equal(calls.get[0][0], HOST + "/api/v1/uploads/abc");
        assert.equal(calls.delete[0][0], HOST + "/api/v1/uploads/abc");
        assert.equal(calls.post[0][0], HOST + "/api/v1/uploads/abc/copy");
        assert.deepEqual(calls.post[0][1], { copyLocation: "ATTACHMENT", tableName: "M_InOut", recordId: "5" });
        assert.equal(calls.get[1][0], HOST + "/api/v1/uploads");
    });

    test("refuses a session request without an upload id", async () => {
        await assert.rejects(upload().putChunk(1, 1, new ArrayBuffer(1)), /No upload id/);
        assert.equal(calls.put.length, 0);
    });
});

describe("iRestAuth", () => {
    test("logs out with the token in the body and no Authorization header", async () => {
        await iRestAuth().hostUrl(HOST).authToken("tok").logOut();

        const [url, body, options] = calls.post[0];
        assert.equal(url, HOST + "/api/v1/auth/logout");
        assert.deepEqual(body, { token: "tok" });
        assert.ok(!("Authorization" in options.headers));
    });

    test("passes request options such as a signal through", async () => {
        const { signal } = new AbortController();
        await iRestAuth().hostUrl(HOST).userName("u").password("p").clientId(0).roleId(0).oneStepLogIn({ signal });

        const [, body, options] = calls.post[0];
        assert.deepEqual(body, { userName: "u", password: "p", parameters: { clientId: 0, roleId: 0 } });
        assert.equal(options.signal, signal);
    });
});


describe("restError", () => {
    test("marks a request that got no answer as no connection", () => {
        assert.deepEqual(restError({ message: "Network Error", request: {} }),
            { title: "Error", message: "Network Error", noConnection: true });
    });

    test("does not mark a request the server answered", () => {
        assert.deepEqual(restError({ request: {}, response: { status: 500, data: { title: "Save error", detail: "Locked" } } }),
            { title: "Save error", message: "Locked" });
    });

    test("does not mark an error thrown before any request was sent", () => {
        assert.deepEqual(restError(new Error("Your account is not linked to a driver")),
            { title: "Error", message: "Your account is not linked to a driver" });
    });
});

describe("fetch client", () => {
    const fakeFetch = (status, body, contentType = "application/json") => async (url, init) => {
        fakeFetch.last = { url, init };
        return new Response(body, { status, headers: { "Content-Type": contentType } });
    };

    test("sends JSON, parses JSON and returns status, data and headers", async () => {
        const client = getFetchClient(fakeFetch(201, JSON.stringify({ id: 7 })));
        const response = await client.post(HOST + "/x", { a: 1 }, { headers: { "Content-Type": "application/json" } });

        assert.equal(fakeFetch.last.init.method, "POST");
        assert.equal(fakeFetch.last.init.body, '{"a":1}');
        assert.equal(response.status, 201);
        assert.deepEqual(response.data, { id: 7 });
        assert.equal(response.headers["content-type"], "application/json");
    });

    test("throws an axios-shaped error that restError understands", async () => {
        const client = getFetchClient(fakeFetch(400, JSON.stringify({ title: "Bad", detail: "No column Foo" })));
        const error = await client.get(HOST + "/x").catch((e) => e);

        assert.equal(error.response.status, 400);
        assert.deepEqual(restError(error), { title: "Bad", message: "No column Foo" });
    });

    test("keeps a non-JSON error body as text", async () => {
        const client = getFetchClient(fakeFetch(500, "<html><title>Server Error</title></html>", "text/html"));
        const error = await client.get(HOST + "/x").catch((e) => e);
        assert.deepEqual(restError(error), { title: "Error", message: "Server Error" });
    });

    test("reports a refused connection as no answer", async () => {
        const client = getFetchClient(async () => {
            throw new TypeError("fetch failed", { cause: { code: "ECONNREFUSED" } });
        });
        const error = await client.get(HOST + "/x").catch((e) => e);

        assert.match(error.message, /got no answer: ECONNREFUSED/);
        assert.equal(restError(error).noConnection, true);
    });

    test("sends binary bodies unchanged and lets an abort through", async () => {
        const client = getFetchClient(fakeFetch(200, ""));
        const bytes = new Uint8Array([1, 2]);
        const response = await client.put(HOST + "/x", bytes);
        assert.equal(fakeFetch.last.init.body, bytes);
        assert.equal(response.data, "");

        const controller = new AbortController();
        controller.abort();
        const aborting = getFetchClient(async (url, init) => {
            init.signal.throwIfAborted();
        });
        await assert.rejects(aborting.get(HOST + "/x", { signal: controller.signal }), { name: "AbortError" });
    });
});

describe("iRestModel.getAll", () => {
    const page = (records, rowCount) => ({ data: { records, "row-count": rowCount } });
    const model = () => iRestModel("x_product_barcode").hostUrl(HOST).orderBy("X_Product_Barcode_ID");
    const answering = (...pages) => {
        HttpClient.setClient({ ...recordingClient, get: async (...args) => {
            calls.get.push(args);
            return pages.shift();
        } });
    };

    test("pages with skip until the row count is reached", async () => {
        answering(page([{ id: 1 }, { id: 2 }], 3), page([{ id: 3 }], 3));

        assert.deepEqual(await model().getAll(2), [{ id: 1 }, { id: 2 }, { id: 3 }]);
        const urls = calls.get.map(([url]) => url);
        assert.ok(urls[0].includes("$top=2") && !urls[0].includes("$skip"));
        assert.ok(urls[1].includes("$top=2&$skip=2"));
    });

    test("stops on an empty page", async () => {
        answering(page([{ id: 1 }], 5), page([], 5));

        assert.deepEqual(await model().getAll(), [{ id: 1 }]);
        assert.equal(calls.get.length, 2);
    });

    test("refuses to page without an order", async () => {
        await assert.rejects(iRestModel("x_product_barcode").hostUrl(HOST).getAll());
        assert.equal(calls.get.length, 0);
    });
});

describe("native client", () => {
    const capacitor = () => {
        const requests = [];
        return { requests, request: async (r) => { requests.push(r); return { status: 200, data: {} }; } };
    };

    test("sends binary bodies as base64 with the file data type", async () => {
        const http = capacitor();
        const bytes = new Uint8Array([0, 1, 2, 250, 251]);

        await getNativeClient(http).put("u", bytes.subarray(1, 4), {
            headers: { "Content-Type": "application/octet-stream" },
        });

        const [request] = http.requests;
        assert.equal(request.data, btoa(String.fromCharCode(1, 2, 250)));
        assert.equal(request.dataType, "file");
        assert.equal(request.headers["Content-Type"], "application/octet-stream");
    });

    test("keeps json bodies as they are", async () => {
        const http = capacitor();

        await getNativeClient(http).post("u", { a: 1 });

        const [request] = http.requests;
        assert.deepEqual(request.data, { a: 1 });
        assert.ok(!("dataType" in request));
        assert.equal(request.headers["Content-Type"], "application/json");
    });

    test("passes the response type through", async () => {
        const http = capacitor();
        await getNativeClient(http).get("u", { responseType: "json" });
        assert.equal(http.requests[0].responseType, "json");
    });

    test("throws an error restError understands on a failed status", async () => {
        const client = getNativeClient({ request: async () => ({ status: 404, data: { title: "Not found", detail: "No record 5" } }) });
        const error = await client.get("u").catch((e) => e);
        assert.deepEqual(restError(error), { title: "Not found", message: "No record 5" });
    });
});

describe("runAuthRequest", () => {
    const unauthorized = () => Object.assign(new Error("401"), { response: { status: 401 } });

    test("refreshes the token once on a 401 and retries with it", async () => {
        HttpClient.setClient({ ...recordingClient, post: async (...args) => {
            calls.post.push(args);
            return { data: { token: "new", refresh_token: "r2" } };
        } });
        const refreshed = [];
        const seen = [];
        const request = async (session) => {
            seen.push(session.authToken);
            if (session.authToken === "old") throw unauthorized();
            return "ok";
        };

        const session = { authToken: "old", refreshToken: "r1", userId: 1, clientId: 2 };
        assert.equal(await runAuthRequest(session, request, { onRefresh: (d) => refreshed.push(d) }), "ok");
        assert.deepEqual(seen, ["old", "new"]);
        assert.deepEqual(refreshed, [{ token: "new", refresh_token: "r2" }]);
    });

    test("rethrows a 401 it cannot refresh, after reporting it", async () => {
        const failed = [];
        await assert.rejects(
            runAuthRequest({ authToken: "old" }, async () => { throw unauthorized(); }, { onFailedRefresh: (e) => failed.push(e) }),
            /401/
        );
        assert.equal(failed.length, 1);
    });

    test("shares one refresh between requests that fail together", async () => {
        let refreshes = 0;
        HttpClient.setClient({ ...recordingClient, post: async () => {
            refreshes++;
            await new Promise((resolve) => setTimeout(resolve, 5));
            return { data: { token: "new" } };
        } });
        const request = async (session) => {
            if (session.authToken === "old") throw unauthorized();
            return session.authToken;
        };
        const session = { authToken: "old", refreshToken: "shared" };

        assert.deepEqual(await Promise.all([runAuthRequest(session, request), runAuthRequest(session, request)]), ["new", "new"]);
        assert.equal(refreshes, 1);
    });

    test("tries the refresh again after one that failed", async () => {
        let fail = true;
        HttpClient.setClient({ ...recordingClient, post: async () => {
            if (fail) throw new Error("offline");
            return { data: { token: "new" } };
        } });
        const request = async (session) => {
            if (session.authToken === "old") throw unauthorized();
            return session.authToken;
        };
        const session = { authToken: "old", refreshToken: "retry" };

        await assert.rejects(runAuthRequest(session, request), /offline/);
        fail = false;
        assert.equal(await runAuthRequest(session, request), "new");
    });

    test("passes other errors straight through", async () => {
        await assert.rejects(runAuthRequest({}, async () => { throw new Error("boom"); }), /boom/);
    });
});

describe("package entry", () => {
    test("exposes every builder and helper on the default export", () => {
        for (const key of ["model", "modelExpand", "process", "reference", "upload", "batch", "batchRef", "auth",
            "condition", "setHostUrl", "setHttpClient", "getAxiosClient", "getFetchClient", "getNativeClient",
            "restError", "runAuthRequest"]) {
            assert.ok(key in idempiere, key);
        }
    });
});

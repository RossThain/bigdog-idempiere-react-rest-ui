import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

// A stand-in for the iDempiere server, for working on the UI without one (`npm run dev:mock`): answers /api with what
// a real server answered while `npm run dev:record` ran. What wasn't recorded gets a 404 saying so, and nothing is
// kept: a save answers as the recorded one did. Record only against the GardenWorld demo, as the file is
// committed. Passwords and tokens are never written.

const FILE = fileURLToPath(new URL("./gardenworld.json", import.meta.url));

const TOKEN = "mock-token";

const readBody = async (request) => {
    const parts = [];
    for await (const part of request) parts.push(part);
    return Buffer.concat(parts);
}

// What makes two calls the same: a login's body holds the password and token, so any login is the recorded one,
// except for the client, role... asked for.
const keyOf = (method, url, body) => {
    const path = decodeURIComponent(url);
    if(path.startsWith("/api/v1/auth/")) return `${method} ${path.split("?token=")[0]}`;
    return `${method} ${path}${body.length > 0 ? " " + body.toString("utf8") : ""}`;
}

// A session's tokens, wherever the answer has them.
const withoutTokens = (text) => text.replace(/"(token|refresh_token)"\s*:\s*"[^"]*"/g, `"$1":"${TOKEN}"`);

const isText = (type) => /json|text|xml|javascript/.test(type);

const restMock = (mode, serverUrl) => (mode === "record" || mode === "replay") && {
    name: "rest-mock",
    configureServer(server) {
        const calls = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
        const send = (response, { status, type, text, base64 }) => {
            response.statusCode = status;
            if(type) response.setHeader("Content-Type", type);
            response.end(base64 !== undefined ? Buffer.from(base64, "base64") : text);
        };

        const replay = async (request, response) => {
            const key = keyOf(request.method, request.url, await readBody(request));
            send(response, calls[key] ?? { status: 404, type: "application/json", text: JSON.stringify({ title: "Not recorded",
                status: 404, detail: `The mock server has no answer for ${key.slice(0, 200)}` }) });
        };

        const record = async (request, response) => {
            const body = await readBody(request);
            const headers = Object.fromEntries(["accept", "authorization", "content-type"].flatMap((name) =>
                request.headers[name] ? [[name, request.headers[name]]] : []));
            const answer = await fetch(serverUrl + request.url, { method: request.method, headers, body: body.length > 0 ? body : undefined });
            const content = Buffer.from(await answer.arrayBuffer());
            const type = answer.headers.get("content-type") ?? "";
            const text = isText(type) || content.length === 0;
            send(response, { status: answer.status, type, ...(text ? { text: content } : { base64: content.toString("base64") }) });
            // A refused call is worth nothing later: the session had ended, or the role may not.
            if(answer.status === 401) return;
            calls[keyOf(request.method, request.url, body)] = { status: answer.status, type,
                ...(text ? { text: withoutTokens(content.toString("utf8")) } : { base64: content.toString("base64") }) };
            writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(calls).sort(([ a ], [ b ]) => a < b ? -1 : 1)), null, 1) + "\n");
        };

        // Before the proxy, which would send them on.
        server.middlewares.use((request, response, next) => {
            if(!request.url?.startsWith("/api/")) return next();
            (mode === "record" ? record : replay)(request, response).catch(next);
        });
    },
};

export default restMock;

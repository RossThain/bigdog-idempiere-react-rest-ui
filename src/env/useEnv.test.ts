import {describe, expect, it} from "vitest";
import {CTX} from "./context";
import {tokensFromOtherTab} from "./useEnv";

const session = (refreshToken: string, roleId = 102) => ({
    auth: { authToken: "a", refreshToken },
    context: { [CTX.clientId]: 11, [CTX.userId]: 101, [CTX.roleId]: roleId, [CTX.organizationId]: 11 },
});
const stored = (state: object) => JSON.stringify({ state, version: 0 });

describe("tokensFromOtherTab", () => {
    it("takes newer tokens of the same session", () => {
        expect(tokensFromOtherTab(stored(session("new")), session("old"))).toEqual({ authToken: "a", refreshToken: "new" });
    });

    it("leaves another role's session, a log out, and its own tokens", () => {
        expect(tokensFromOtherTab(stored(session("new", 103)), session("old"))).toBeUndefined();
        expect(tokensFromOtherTab(stored({ auth: null, context: {} }), session("old"))).toBeUndefined();
        expect(tokensFromOtherTab(stored(session("old")), session("old"))).toBeUndefined();
        expect(tokensFromOtherTab(null, session("old"))).toBeUndefined();
        expect(tokensFromOtherTab(stored(session("new")), { auth: null, context: {} })).toBeUndefined();
    });
});

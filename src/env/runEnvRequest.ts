import idempiere from "idempiere-rest-client";
import useEnv from "./useEnv";
import {contextNumber, CTX} from "./context";

export type EnvRequest<T> = (authToken: string) => Promise<T>;

// Runs a REST call with the session's token. On a 401 it refreshes the token once, saves the new
// tokens and retries; when the refresh fails the session ends.
const runEnvRequest = async <T>(request: EnvRequest<T>): Promise<T> => {
    const { auth, context, updateTokens, logOut } = useEnv.getState();
    if(!auth) throw new Error("Not logged in");

    const session = {
        ...auth,
        userId: contextNumber(context, CTX.userId),
        clientId: contextNumber(context, CTX.clientId),
    };
    return idempiere.runAuthRequest(session, (current) => request(current.authToken), {
        onRefresh: ({ token, refresh_token }) => updateTokens(token, refresh_token),
        onFailedRefresh: () => logOut(),
    });
}

export default runEnvRequest;

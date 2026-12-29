import attemptLoginRefresh from "./refreshLoginController.js";

const isUnauthorized = (error) => {
    return error
        && (
            (error.response && error.response.status === 401)
            || (error.status === 401)
        )
}

const runAuthRequest = async (session, request, {onRefresh, onFailedRefresh}={}) => {
    try {
        return await request(session);
    } catch (e) {
        if(isUnauthorized(e)) {
            if(session.refreshToken) {
                const refresh_token = session?.refreshToken;
                const userId = session?.userId;
                const clientId = session?.clientId;

                const authToken = await attemptLoginRefresh({refresh_token, userId, clientId}, {onRefresh, onFailedRefresh});
                const updatedSession = {
                    ...session,
                    authToken
                }
                return await request(updatedSession);
            }
            onFailedRefresh?.(e);
            throw e;
        } else {
            throw e;
        }
    }
}

export default runAuthRequest;

import iRest from "../api/iRest.js";

const runRefresh = async ({refresh_token, userId, clientId}, {onRefresh, onFailedRefresh}) => {

    try {
        const result = await iRest.auth()
            .refreshToken(refresh_token)
            .clientId(clientId)
            .userId(userId)
            .postRefresh();
        onRefresh?.(result.data);
        return result.data.token;
    } catch (e) {
        const statusCode = e.response?.status;
        if(statusCode >= 400 && statusCode < 501) {
            onFailedRefresh?.(e);
        }
        throw e;
    }
}

const attemptMap = {};

// Requests that fail together share one refresh. The attempt is forgotten once it settles, so a
// refresh that failed (say, offline) is tried again next time rather than failing at once forever
const attemptLoginRefresh = ({refresh_token, userId, clientId}, {onRefresh, onFailedRefresh}={}) => {
    if(!attemptMap[refresh_token]) {
        attemptMap[refresh_token] = runRefresh({refresh_token, userId, clientId}, {onRefresh, onFailedRefresh})
            .finally(() => { delete attemptMap[refresh_token]; });
    }
    return attemptMap[refresh_token];
}

export default attemptLoginRefresh;

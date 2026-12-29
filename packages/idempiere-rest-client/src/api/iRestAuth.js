import HttpClient from "../connect/httpClient.js";
import { iRestConfig } from "../config/iRestConfig.js";


const iRestAuth = () => {
    const { HOST_URL, API_AUTH, API_TOKEN, API_BASE } = iRestConfig;

    const setUp = {
        hostUrl: HOST_URL
    };
    const builder = {};

    const getHostUrl = () => {
        return setUp.hostUrl ? setUp.hostUrl : "";
    }

    // Request options such as a signal pass through; the headers here are always sent
    const getOptions = (options) => {
        return {
            ...options,
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Authorization": "Bearer " + setUp.authToken,
            }
        }
    }

    const getPublicOptions = (options) => ({
        ...options,
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
    });

    builder.hostUrl = (hostUrl) => {
        setUp.hostUrl = hostUrl;
        return builder;
    }

    builder.userName = (userName) => {
        setUp.userName = userName;
        return builder;
    }

    builder.password = (password) => {
        setUp.password = password;
        return builder;
    }

    builder.clientId = (clientId) => {
        setUp.clientId = clientId;
        return builder;
    }

    builder.roleId = (roleId) => {
        setUp.roleId = roleId;
        return builder;
    }

    builder.organizationId = (organizationId) => {
        setUp.organizationId = organizationId;
        return builder;
    }

    builder.warehouseId = (warehouseId) => {
        setUp.warehouseId = warehouseId;
        return builder;
    }

    builder.language = (language) => {
        setUp.language = language;
        return builder;
    }

    builder.authToken = (authToken) => {
        setUp.authToken = authToken;
        return builder;
    }

    builder.refreshToken = (refreshToken) => {
        setUp.refreshToken = refreshToken;
        return builder;
    }

    builder.userId = (userId) => {
        setUp.userId = userId;
        return builder;
    }

    ///============ URL ============///

    const getApiUrl = () => {
        return getHostUrl() + API_BASE + API_AUTH
    }

    builder.getLogInUrl = () => {
        return getApiUrl() + API_TOKEN;
    }
    builder.getLogInBody = () => {
        return {
            "userName": setUp.userName,
            "password": setUp.password
        }
    }
    builder.getCompleteLogInBody = () => {
        const parameters = {
            clientId: setUp.clientId,
            roleId: setUp.roleId,
        };

        if(setUp.organizationId != null) parameters.organizationId = setUp.organizationId;
        if(setUp.warehouseId != null) parameters.warehouseId = setUp.warehouseId;
        if(setUp.language != null) parameters.language = setUp.language;

        return parameters;
    }
    builder.getOneStepBodyLogIn = () => {
        const logIn = builder.getLogInBody();
        const parameters = {};

        if(setUp.clientId != null) parameters.clientId = setUp.clientId;
        if(setUp.roleId != null) parameters.roleId = setUp.roleId;
        if(setUp.organizationId != null) parameters.organizationId = setUp.organizationId;
        if(setUp.warehouseId != null) parameters.warehouseId = setUp.warehouseId;
        if(setUp.language != null) parameters.language = setUp.language;

        return {
            ...logIn,
            parameters,
        }
    }

    builder.getRolesUrl = () => {
        return `${getApiUrl()}/roles?client=${setUp.clientId}`
    }

    builder.getOrganizationsUrl = () => {
        return `${getApiUrl()}/organizations?client=${setUp.clientId}&role=${setUp.roleId}`
    }

    builder.getWarehousesUrl = () => {
        return `${getApiUrl()}/warehouses?client=${setUp.clientId}&role=${setUp.roleId}&organization=${setUp.organizationId}`
    }

    builder.getLanguagesUrl = () => {
        return `${getApiUrl()}/language?client=${setUp.clientId}`
    }

    builder.getLogOutUrl = () => {
        return `${getApiUrl()}/logout`
    }
    builder.LogOutBody = () => {
        return { "token": setUp.authToken }
    }

    builder.getRefreshUrl = () => {
        return `${getApiUrl()}/refresh`
    }
    builder.getRefreshBody = () => {
        const body = {
            "refresh_token": setUp.refreshToken
        };
        if(setUp.clientId != null) body.clientId = setUp.clientId;
        if(setUp.userId != null) body.userId = setUp.userId;
        return body;
    }

    ///============ REQUEST ============///

    const checkHost = (call) => {
        if(!setUp.hostUrl) {
            console.error("No host url set in rest auth",call);
            throw new Error("No host url set in rest auth" + call);
        }
    }

    builder.logIn = async (options) => {
        checkHost("logIn");
        return HttpClient.post(builder.getLogInUrl(), builder.getLogInBody(), getPublicOptions(options));
    }
    builder.completeLogIn = async (options) => {
        checkHost("completeLogIn");
        return HttpClient.put(builder.getLogInUrl(), builder.getCompleteLogInBody(), getOptions(options));
    }
    builder.oneStepLogIn = async (options) => {
        checkHost("oneStepLogIn");
        return HttpClient.post(builder.getLogInUrl(), builder.getOneStepBodyLogIn(), getPublicOptions(options));
    }

    builder.getRoles = async (options) => {
        return HttpClient.get(builder.getRolesUrl(), getOptions(options));
    }

    builder.getOrganizations = async (options) => {
        return HttpClient.get(builder.getOrganizationsUrl(), getOptions(options));
    }

    builder.getWarehouses = async (options) => {
        return HttpClient.get(builder.getWarehousesUrl(), getOptions(options));
    }

    builder.getLanguages = async (options) => {
        return HttpClient.get(builder.getLanguagesUrl(), getOptions(options));
    }

    // Revokes the token, so nothing recorded during a run can be used after it
    builder.logOut = async (options) => {
        checkHost("logOut");
        return HttpClient.post(builder.getLogOutUrl(), builder.LogOutBody(), getPublicOptions(options));
    }

    builder.postRefresh = async (options) => {
        return HttpClient.post(builder.getRefreshUrl(), builder.getRefreshBody(), getPublicOptions(options));
    }

    return builder;

}

export default iRestAuth;

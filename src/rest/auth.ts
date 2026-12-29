import idempiere from "idempiere-rest-client";
import type {LoggedIn, LoginParameters, NamedId, SessionTokens} from "./types";

interface RawLogIn {
    token: string;
    clients?: NamedId[];
}

interface RawRoles {
    roles?: NamedId[];
}

interface RawOrganizations {
    organizations?: NamedId[];
}

interface RawWarehouses {
    warehouses?: NamedId[];
}

interface RawCompleteLogIn {
    token: string;
    refresh_token: string;
    userId: number;
    language: string;
    menuTreeId: number;
}

export const logIn = async (userName: string, password: string): Promise<LoggedIn> => {
    const { data } = await idempiere.auth().userName(userName).password(password).logIn<RawLogIn>();
    return { authToken: data.token, clients: data.clients ?? [] };
}

export const getRoles = async (authToken: string, clientId: number): Promise<NamedId[]> => {
    const { data } = await idempiere.auth().authToken(authToken).clientId(clientId).getRoles<RawRoles>();
    return data.roles ?? [];
}

export const getOrganizations = async (authToken: string, clientId: number, roleId: number): Promise<NamedId[]> => {
    const { data } = await idempiere.auth().authToken(authToken).clientId(clientId).roleId(roleId)
        .getOrganizations<RawOrganizations>();
    return data.organizations ?? [];
}

export const getWarehouses = async (authToken: string, clientId: number, roleId: number, organizationId: number): Promise<NamedId[]> => {
    const { data } = await idempiere.auth().authToken(authToken).clientId(clientId).roleId(roleId)
        .organizationId(organizationId).getWarehouses<RawWarehouses>();
    return data.warehouses ?? [];
}

export const completeLogIn = async (authToken: string, parameters: LoginParameters): Promise<SessionTokens> => {
    const builder = idempiere.auth().authToken(authToken)
        .clientId(parameters.clientId)
        .roleId(parameters.roleId);
    if(parameters.organizationId != null) builder.organizationId(parameters.organizationId);
    if(parameters.warehouseId != null) builder.warehouseId(parameters.warehouseId);
    if(parameters.language != null) builder.language(parameters.language);

    const { data } = await builder.completeLogIn<RawCompleteLogIn>();
    return {
        ...parameters,
        authToken: data.token,
        refreshToken: data.refresh_token,
        userId: data.userId,
        language: data.language,
        menuTreeId: data.menuTreeId,
    };
}

export const logOut = async (authToken: string) => {
    await idempiere.auth().authToken(authToken).logOut();
}

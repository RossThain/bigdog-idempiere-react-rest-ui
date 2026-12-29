declare module "idempiere-rest-client" {
    export interface HttpOptions {
        headers?: Record<string, string>;
        signal?: AbortSignal;
        timeout?: number;
        responseType?: "json" | "text" | "arraybuffer";
    }

    export interface HttpResponse<T = unknown> {
        status: number;
        data: T;
        headers: Record<string, string>;
    }

    export interface HttpClientImpl {
        get<T = unknown>(url: string, options?: HttpOptions): Promise<HttpResponse<T>>;
        put<T = unknown>(url: string, body: unknown, options?: HttpOptions): Promise<HttpResponse<T>>;
        post<T = unknown>(url: string, body: unknown, options?: HttpOptions): Promise<HttpResponse<T>>;
        delete<T = unknown>(url: string, options?: HttpOptions): Promise<HttpResponse<T>>;
    }

    export const HttpClient: HttpClientImpl;

    export const iRestConfig: {
        HOST_URL: string;
        API_BASE: string;
    };

    export interface AuthSession {
        authToken?: string;
        refreshToken?: string;
        userId?: number;
        clientId?: number;
    }

    export interface RefreshedTokens {
        token: string;
        refresh_token: string;
    }

    export interface RefreshCallbacks {
        onRefresh?: (tokens: RefreshedTokens) => void;
        onFailedRefresh?: (error: unknown) => void;
    }

    export function runAuthRequest<S extends AuthSession, T>(
        session: S,
        request: (session: S) => Promise<T>,
        callbacks?: RefreshCallbacks,
    ): Promise<T>;

    export interface RestError {
        title: string;
        message: string;
        noConnection?: boolean;
    }

    export function restError(error: unknown): RestError;

    export function getFetchClient(
        fetchImpl?: typeof fetch,
        defaults?: { timeout?: number },
    ): HttpClientImpl;

    export interface AuthBuilder {
        userName(userName: string): AuthBuilder;
        password(password: string): AuthBuilder;
        clientId(clientId: number): AuthBuilder;
        roleId(roleId: number): AuthBuilder;
        organizationId(organizationId: number): AuthBuilder;
        warehouseId(warehouseId: number): AuthBuilder;
        language(language: string): AuthBuilder;
        authToken(authToken: string): AuthBuilder;
        logIn<T = unknown>(options?: HttpOptions): Promise<HttpResponse<T>>;
        completeLogIn<T = unknown>(options?: HttpOptions): Promise<HttpResponse<T>>;
        getRoles<T = unknown>(options?: HttpOptions): Promise<HttpResponse<T>>;
        getOrganizations<T = unknown>(options?: HttpOptions): Promise<HttpResponse<T>>;
        getWarehouses<T = unknown>(options?: HttpOptions): Promise<HttpResponse<T>>;
        logOut<T = unknown>(options?: HttpOptions): Promise<HttpResponse<T>>;
    }

    export interface ModelBuilder {
        id(id: number | string): ModelBuilder;
        select(...columns: string[]): ModelBuilder;
        filter(...conditions: string[]): ModelBuilder;
        orderBy(...columns: string[]): ModelBuilder;
        top(top: number): ModelBuilder;
        skip(skip: number): ModelBuilder;
        authToken(token: string): ModelBuilder;
        get<T = unknown>(options?: HttpOptions): Promise<HttpResponse<T>>;
        // Every record, `pageSize` at a time; needs an orderBy.
        getAll<T = unknown>(pageSize: number, options?: HttpOptions): Promise<T[]>;
        post<T = unknown>(data: unknown, options?: HttpOptions): Promise<HttpResponse<T>>;
        put<T = unknown>(data: unknown, options?: HttpOptions): Promise<HttpResponse<T>>;
    }

    const idempiere: {
        setHostUrl(hostUrl: string): void;
        setHttpClient(client: HttpClientImpl): void;
        getFetchClient: typeof getFetchClient;
        restError: typeof restError;
        runAuthRequest: typeof runAuthRequest;
        auth(): AuthBuilder;
        model(tableName: string): ModelBuilder;
    };

    export default idempiere;
}

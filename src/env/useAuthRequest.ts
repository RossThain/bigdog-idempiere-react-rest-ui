import {useState} from "react";
import idempiere, {type RestError} from "idempiere-rest-client";
import runEnvRequest, {type EnvRequest} from "./runEnvRequest";

interface RequestStatus<T> {
    loading: boolean;
    error: RestError | null;
    result: T | null;
}

interface RequestCallbacks<T> {
    onSuccess?: (result: T) => void;
    onError?: (error: RestError) => void;
    onBefore?: () => void;
}

const IDLE = { loading: false, error: null, result: null };

const useAuthRequest = <T = unknown>() => {

    const [ requestStatus, setRequestStatus ] = useState<RequestStatus<T>>(IDLE);

    const sendRequest = async (request: EnvRequest<T>, { onSuccess, onError }: RequestCallbacks<T>) => {
        try {
            const result = await runEnvRequest(request);
            setRequestStatus({ loading: false, error: null, result });
            onSuccess?.(result);
        } catch (e) {
            const error = idempiere.restError(e);
            setRequestStatus({ loading: false, error, result: null });
            onError?.(error);
        }
    }

    const sendIt = (request: EnvRequest<T>, { onSuccess, onError, onBefore }: RequestCallbacks<T> = {}) => {
        onBefore?.();
        setRequestStatus({ loading: true, error: null, result: null });
        void sendRequest(request, { onSuccess, onError });
    }

    return {
        ...requestStatus,
        sendIt,
    }
}

export default useAuthRequest;

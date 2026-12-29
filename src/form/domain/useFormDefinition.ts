import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../env/runEnvRequest";
import {getForm} from "../../rest/forms";
import type {FormDefinition} from "../../rest/types";

export interface FormDefinitionModel {
    form?: FormDefinition;
    error?: string;
}

// The AD_Form a form menu entry opens, read once.
const useFormDefinition = (formId?: number): FormDefinitionModel => {
    const [ form, setForm ] = useState<FormDefinition>();
    const [ readError, setReadError ] = useState<string>();

    useEffect(() => {
        if(formId === undefined) return;
        let cancelled = false;
        runEnvRequest((authToken) => getForm(authToken, formId))
            .then((read) => { if(!cancelled) setForm(read); })
            .catch((error) => {
                if(cancelled) return;
                const shown = idempiere.restError(error);
                setReadError(shown.message || shown.title);
            });
        return () => { cancelled = true; };
    }, [formId]);

    return { form, error: formId === undefined ? "No form to open" : readError };
}

export default useFormDefinition;

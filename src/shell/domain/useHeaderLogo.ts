import {useEffect, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import {useContextValue} from "../../env/useEnv";
import {CTX} from "../../env/context";
import {getHeaderLogoUrl} from "../../rest/headerLogo";

// The server's header logo, as ZK shows it: undefined while it is read, null when none is set or
// the role may not read it.
const useHeaderLogo = (): string | null | undefined => {
    const clientId = Number(useContextValue(CTX.clientId));
    const [ logo, setLogo ] = useState<{ clientId: number, url: string | null }>();

    useEffect(() => {
        if(!clientId) return;
        let cancelled = false;
        runEnvRequest((authToken) => getHeaderLogoUrl(authToken))
            .then((url) => { if(!cancelled) setLogo({ clientId, url: url ?? null }); })
            .catch(() => { if(!cancelled) setLogo({ clientId, url: null }); });
        return () => { cancelled = true; };
    }, [clientId]);

    if(!clientId) return null;
    return logo?.clientId === clientId ? logo.url : undefined;
}

export default useHeaderLogo;

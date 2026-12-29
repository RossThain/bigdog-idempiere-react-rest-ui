import {useEffect, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import {hasInfoProcess} from "../../rest/infoProcesses";

// Whether several results of an info window can be selected: as ZK's, where it has a process the role may
// run. Undefined until known; a role that can't read which it has selects one.
const useInfoMultiple = (infoWindowId: number | undefined): boolean | undefined => {
    const [ multiple, setMultiple ] = useState<boolean>();
    useEffect(() => {
        if(infoWindowId === undefined) return;
        let cancelled = false;
        runEnvRequest((authToken) => hasInfoProcess(authToken, infoWindowId)).catch(() => false)
            .then((has) => { if(!cancelled) setMultiple(has); });
        return () => { cancelled = true; };
    }, [infoWindowId]);
    return multiple;
}

export default useInfoMultiple;

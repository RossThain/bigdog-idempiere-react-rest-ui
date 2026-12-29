import {useEffect, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import {queryModel} from "../../rest/models";
import {getSysConfigValue} from "../../rest/sysConfig";

// "" for a button that shows the action's own name.
let request: Promise<string> | undefined;

const read = () => {
    request ??= runEnvRequest(async (authToken) => {
        const [ showsAction, element ] = await Promise.all([
            getSysConfigValue(authToken, "DOCACTIONBUTTON_SHOWACTIONNAME"),
            queryModel(authToken, "ad_element", { select: ["Name"], filter: ["ColumnName eq 'DocAction'"], top: 1 }),
        ]);
        return showsAction === "Y" ? "" : String(element.records[0]?.values.Name ?? "");
    });
    // A failed read is asked again next time.
    request.catch(() => { request = undefined; });
    return request;
}

// What a document action button is called (`WButtonEditor.setValue`): the DocAction element's name,
// "Document Action", unless the system configurator DOCACTIONBUTTON_SHOWACTIONNAME says to show the next
// action. "" for that, or when it can't be read; undefined while reading.
const useDocActionLabel = (enabled: boolean): string | undefined => {
    const [ label, setLabel ] = useState<string>();
    useEffect(() => {
        if(!enabled) return;
        let cancelled = false;
        read().catch(() => "").then((name) => { if(!cancelled) setLabel(name); });
        return () => { cancelled = true; };
    }, [enabled]);
    return enabled ? label : "";
}

export default useDocActionLabel;

import {useEffect, useState} from "react";
import type {Context} from "../../env/context";
import runEnvRequest from "../../env/runEnvRequest";
import {getReferencedValues} from "../../rest/models";
import type {RecordValue} from "../../rest/types";
import {useSetTabTitle, useSetTabUnsaved} from "../../registry/openers";
import {contextText} from "../../windowKit/domain/fieldValue";
import type {WindowView} from "./useWindow";
import {hasEdits} from "./windowState";
import {windowResolver} from "./windowContext";
import {titleReferences, windowTitle} from "./windowTitle";

// Tells the shell tab whether the window has edits (`sorting`: in a sort tab), and sets its title from the window's header record, as ZK does (`windowTitle`). Title logic
// reading a column of a referenced record (`@AD_Window_ID<Name>@`) has it fetched for the saved
// record, each time that record is loaded or saved.
const useWindowTitle = (view: WindowView | null, loginContext: Context, sorting: boolean) => {
    const setTabTitle = useSetTabTitle();
    const setTabUnsaved = useSetTabUnsaved();
    const state = view?.state;
    const unsaved = sorting || (state !== undefined && hasEdits(state));
    useEffect(() => setTabUnsaved?.(unsaved), [unsaved, setTabUnsaved]);
    const header = state?.tabs[0];
    const titleLogic = state?.definition.titleLogic;
    const tableName = state?.definition.tabs[0]?.tableName;
    const saved = header && !header.isNew ? header.saved : null;
    // The fetched values, with the saved record they are for.
    const [ referenced, setReferenced ] = useState<{ for: object; values: Record<string, RecordValue> }>();

    useEffect(() => {
        const references = titleLogic ? titleReferences(titleLogic) : [];
        if(!saved || !tableName || references.length === 0) return;
        let current = true;
        runEnvRequest((authToken) => getReferencedValues(authToken, tableName, saved.id, references))
            .then((values) => { if(current) setReferenced({ for: saved, values }); })
            // The title then reads them as nothing, as ZK's for a value it can't read.
            .catch(() => undefined);
        return () => { current = false; };
    }, [saved, tableName, titleLogic]);

    useEffect(() => {
        if(!state || !header || !setTabTitle) return;
        const resolveInWindow = windowResolver(state, 0, loginContext);
        const fetched = referenced && referenced.for === saved ? referenced.values : {};
        setTabTitle(windowTitle({
            windowName: state.definition.name,
            values: header.values,
            unsaved: state.tabs.some((tab) => tab.isNew || tab.changed.length > 0),
            titleLogic,
            resolve: (name) => name.includes("<") ? contextText(fetched[name]) : resolveInWindow(name),
        }));
    }, [state, header, saved, titleLogic, referenced, loginContext, setTabTitle]);
}

export default useWindowTitle;

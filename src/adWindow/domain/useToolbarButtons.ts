import {useEffect, useMemo, useState} from "react";
import runEnvRequest from "../../env/runEnvRequest";
import useEnv from "../../env/useEnv";
import {CTX} from "../../env/context";
import {getToolbarButtons, type ToolbarButtons} from "../../rest/toolbarButtons";
import type {WindowDefinition} from "../../rest/types";
import {contextText} from "../../windowKit/domain/fieldValue";

const NONE: ToolbarButtons = { hidden: [], hiddenInTab: {}, processes: [] };

// What the window's toolbars leave out for the role, and the processes its tabs add. Until it is read, and when
// it can't be, the toolbars are the standard ones.
const useToolbarButtons = (definition: WindowDefinition | undefined) => {
    const roleId = useEnv((state) => Number(contextText(state.context[CTX.roleId])));
    const [ read, setRead ] = useState<{ definition: WindowDefinition; buttons: ToolbarButtons }>();
    useEffect(() => {
        if(!definition) return;
        let cancelled = false;
        runEnvRequest((authToken) => getToolbarButtons(authToken, definition.id, definition.tabs.map(({ id }) => id), roleId))
            .then((buttons) => { if(!cancelled) setRead({ definition, buttons }); })
            .catch(() => undefined);
        return () => { cancelled = true; };
    }, [definition, roleId]);
    const buttons = read && read.definition === definition ? read.buttons : NONE;
    return useMemo(() => ({
        // The buttons left out while this tab shows, by AD_ToolBarButton.ComponentName.
        hiddenIn: (tabId: number | undefined): ReadonlySet<string> => new Set([...buttons.hidden, ...(tabId === undefined ? [] : buttons.hiddenInTab[tabId] ?? [])]),
        processesOf: (tabId: number) => buttons.processes.filter((button) => button.tabId === tabId),
    }), [buttons]);
}

export default useToolbarButtons;

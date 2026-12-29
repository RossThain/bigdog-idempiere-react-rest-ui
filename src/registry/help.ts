import {createContext, useContext, useEffect} from "react";

// What a shell tab shows, for the help panel: AD_CtxHelp.CtxType's kind, the record in the dictionary and its own
// words, shown where no help was written for it.
export interface HelpTopic {
    kind: "tab" | "process" | "form" | "info";
    id: number;
    name: string;
    description?: string;
    help?: string;
}

export type SetTabHelp = (topic?: HelpTopic) => void;

export const TabHelpContext = createContext<SetTabHelp | undefined>(undefined);

// Tells the help panel what the tab shows; outside a shell tab, nothing.
export const useTabHelp = (kind: HelpTopic["kind"], shown: Omit<HelpTopic, "kind"> | undefined) => {
    const setHelp = useContext(TabHelpContext);
    useEffect(() => {
        if(shown) setHelp?.({ kind, id: shown.id, name: shown.name, description: shown.description, help: shown.help });
    }, [setHelp, kind, shown]);
}

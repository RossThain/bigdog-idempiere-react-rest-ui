import {createContext, useContext, type ComponentType} from "react";
import type {DashboardContent} from "../rest/types";

// What a dashboard gadget (PA_DashboardContent) shows, by its ZulFilePath, as ZK's
// `Extensions.getDashboardGadget` finds one by its zul file. Gadgets are ZK screens, so each needs a
// React one registered here; a gadget with none shows a message.
export interface GadgetProps {
    content: DashboardContent;
}

export type Gadgets = Partial<Record<string, ComponentType<GadgetProps>>>;

export const GadgetContext = createContext<Gadgets>({});

export const useGadgetComponent = (zulFilePath?: string) => {
    const gadgets = useContext(GadgetContext);
    return zulFilePath ? gadgets[zulFilePath] : undefined;
}

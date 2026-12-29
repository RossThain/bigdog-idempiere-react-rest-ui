import {createContext, useContext, type ComponentType} from "react";
import type {QuickEntryDialogProps} from "../adWindow/component/quickEntryDialog/QuickEntryDialog";

// The quick entry dialog, which `App` provides: an info window opens it for its New Record without
// importing the record windows' feature.
export const QuickEntryContext = createContext<ComponentType<QuickEntryDialogProps> | undefined>(undefined);

export const useQuickEntryDialog = () => useContext(QuickEntryContext);

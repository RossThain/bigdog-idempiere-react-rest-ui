import {create} from "zustand";
import type {FieldDefinition} from "../../rest/types";

type HelpedField = Pick<FieldDefinition, "name" | "description" | "help">;

// The field the cursor was last put into, for the help panel's Tool Tip.
const useFieldHelp = create<{ field?: HelpedField }>()(() => ({}));

// For a field's cell: `onFocus={showsHelp(field)}`.
export const showsHelp = (field: HelpedField) => () => useFieldHelp.setState({ field });

export const clearFieldHelp = () => useFieldHelp.setState({ field: undefined });

export default useFieldHelp;

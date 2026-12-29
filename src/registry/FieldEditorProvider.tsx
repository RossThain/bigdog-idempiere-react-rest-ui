import type {ReactNode} from "react";
import {FieldEditorContext, type FieldEditorResolver} from "./fieldEditors";

interface FieldEditorProviderProps {
    resolvers?: FieldEditorResolver[];
    children?: ReactNode;
}

// Build the list once, outside any component, as for ComponentProvider.
const FieldEditorProvider = ({ resolvers = [], children }: FieldEditorProviderProps) => {
    return (
        <FieldEditorContext.Provider value={resolvers}>
            {children}
        </FieldEditorContext.Provider>
    )
}

export default FieldEditorProvider;

import type {ReactNode} from "react";
import ComponentProvider from "./ComponentProvider";
import FieldEditorProvider from "./FieldEditorProvider";
import OpenerProvider from "./OpenerProvider";
import {FormContext} from "./forms";
import {GadgetContext} from "./gadgets";
import type {Registry} from "./plugin";

interface RegistryProviderProps {
    registry: Registry;
    children?: ReactNode;
}

// Everything plugins registered, given to the UI below. Build the registry once (`mergePlugins`),
// not on every render.
const RegistryProvider = ({ registry, children }: RegistryProviderProps) => {
    return (
        <ComponentProvider components={registry.components}>
            <FieldEditorProvider resolvers={registry.fieldEditors}>
                <OpenerProvider openers={registry.openers}>
                    <FormContext.Provider value={registry.forms}>
                        <GadgetContext.Provider value={registry.gadgets}>
                            {children}
                        </GadgetContext.Provider>
                    </FormContext.Provider>
                </OpenerProvider>
            </FieldEditorProvider>
        </ComponentProvider>
    )
}

export default RegistryProvider;

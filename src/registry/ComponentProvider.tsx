import type {ReactNode} from "react";
import {ComponentContext} from "./ComponentContext";
import type {ComponentOverrides} from "./ComponentRegistry";

interface ComponentProviderProps {
    components?: ComponentOverrides;
    children?: ReactNode;
}

const ComponentProvider = ({ components = {}, children }: ComponentProviderProps) => {

    return (
        <ComponentContext.Provider value={components}>
            {children}
        </ComponentContext.Provider>
    )
}

export default ComponentProvider;

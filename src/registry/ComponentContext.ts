import {createContext, useContext} from "react";
import type {ComponentKey, ComponentOverrides} from "./ComponentRegistry";

export const ComponentContext = createContext<ComponentOverrides>({});

export const useComponent = <K extends ComponentKey>(key: K) => {
    const components = useContext(ComponentContext);
    return components[key];
};

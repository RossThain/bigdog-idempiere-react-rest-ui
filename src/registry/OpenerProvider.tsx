import type {ReactNode} from "react";
import {OpenerContext, type Openers} from "./openers";

interface OpenerProviderProps {
    openers?: Openers;
    children?: ReactNode;
}

// Build the map once, outside any component, as for ComponentProvider.
const OpenerProvider = ({ openers = {}, children }: OpenerProviderProps) => {
    return (
        <OpenerContext.Provider value={openers}>
            {children}
        </OpenerContext.Provider>
    )
}

export default OpenerProvider;

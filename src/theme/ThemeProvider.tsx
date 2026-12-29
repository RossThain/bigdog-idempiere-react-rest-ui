import './base.css'
import {useLayoutEffect, type ReactNode} from "react";
import type {Theme} from "./tokens";
import {BrandContext, defaultBrand, type Brand} from "./brand";

interface ThemeProviderProps {
    theme: Theme;
    brand?: Brand;
    children?: ReactNode;
}

/**
 * Writes the theme's tokens onto the document root as CSS variables. Runs as a layout effect,
 * so the variables are set before the first paint. Pass a different theme (e.g. after login)
 * to restyle the app without re-rendering components.
 */
const ThemeProvider = ({ theme, brand = defaultBrand, children }: ThemeProviderProps) => {

    useLayoutEffect(() => {
        const style = document.documentElement.style;
        const entries = Object.entries(theme);
        for (const [token, value] of entries) style.setProperty(token, value);
        return () => {
            for (const [token] of entries) style.removeProperty(token);
        };
    }, [theme]);

    return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>;
}

export default ThemeProvider;

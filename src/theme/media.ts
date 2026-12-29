import {useCallback, useSyncExternalStore} from "react";

// The screen sizes the layout changes at, for components whose markup changes, not only their
// CSS. The widths are ZK's (`ClientInfo`). CSS can't read a variable in a media query, so a
// component's CSS repeats the condition: keep the two alike.
export const MEDIA = {
    // A phone: one column, dialogs filling the screen.
    phone: "(max-width: 700px)",
    // Too narrow for the side panel beside the tabs: it is a drawer.
    compact: "(max-width: 1000px)",
    // Too narrow for a whole window toolbar, whose buttons are wider for a finger.
    shortToolbar: "(max-width: 700px), (max-width: 1000px) and (pointer: coarse)",
    // Used mainly with a finger: larger targets (`theme/touch.ts`), and a tap opens.
    touch: "(pointer: coarse)",
} as const;

// Whether the screen matches a media query, following it as the screen turns or is resized.
export const useMediaQuery = (query: string): boolean => {
    const subscribe = useCallback((onChange: () => void) => {
        const list = window.matchMedia(query);
        list.addEventListener("change", onChange);
        return () => list.removeEventListener("change", onChange);
    }, [query]);
    return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

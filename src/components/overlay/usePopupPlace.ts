import {type RefObject, useLayoutEffect, useRef} from "react";

// Keeps an open popup against its box, as ZK's: just below it, or above when there is more room there.
// It floats over the page (`position: fixed`), so a scrolling container can't cut it off, and is placed
// again as anything scrolls, the window resizes, or `content` changes. The class "above" says which way,
// and `--popup-box-width` how wide the box is.
// Gives the ref the popup takes.
const usePopupPlace = <T extends HTMLElement>(open: boolean, box: RefObject<HTMLElement | null>, content?: unknown): RefObject<T | null> => {
    const popup = useRef<T>(null);
    useLayoutEffect(() => {
        if(!open) return;
        const place = () => {
            const anchor = box.current?.getBoundingClientRect();
            const shown = popup.current;
            if(!anchor || !shown) return;
            const below = window.innerHeight - anchor.bottom;
            const up = shown.offsetHeight > below && anchor.top > below;
            shown.classList.toggle("above", up);
            shown.style.setProperty("--popup-box-width", `${anchor.width}px`);
            shown.style.left = `${Math.max(0, Math.min(anchor.left, window.innerWidth - shown.offsetWidth))}px`;
            shown.style.top = up ? "" : `${anchor.bottom}px`;
            shown.style.bottom = up ? `${window.innerHeight - anchor.top}px` : "";
        };
        place();
        window.addEventListener("scroll", place, true);
        window.addEventListener("resize", place);
        return () => {
            window.removeEventListener("scroll", place, true);
            window.removeEventListener("resize", place);
        };
    }, [open, box, content]);
    return popup;
}

export default usePopupPlace;

import type {MouseEvent} from "react";
import type {IContextMenuPoint} from "../../components/contextMenu/IContextMenu";
import {MEDIA, useMediaQuery} from "../../theme/media";

// A field's right click, opening its menu in place of the browser's. Not with a finger, as ZK's: a long
// press there selects text and pastes, and tapping the field's label opens the menu. Nor in a dialog opened from the
// field, whose clicks reach the field too.
const useMenuEvent = (onMenu: ((at: IContextMenuPoint) => void) | undefined) => {
    const touch = useMediaQuery(MEDIA.touch);
    return !onMenu || touch ? undefined : (event: MouseEvent) => {
        const dialog = (event.target as Element).closest(".iOverlay");
        if(dialog && !dialog.contains(event.currentTarget)) return;
        event.preventDefault();
        onMenu({ x: event.clientX, y: event.clientY });
    };
}

export default useMenuEvent;

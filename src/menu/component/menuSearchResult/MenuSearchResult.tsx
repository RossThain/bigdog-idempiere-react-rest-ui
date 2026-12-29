import './menuSearchResult.css'
import type {ComponentProps} from "react";
import {MENU_ACTION, type MenuNode} from "../../../rest/types";
import {highlightParts} from "../../domain/menuSearch";
import MenuIcon from "../menuIcon/MenuIcon";
import FavouriteStar from "../favouriteStar/FavouriteStar";
import NewRecordButton from "../newRecordButton/NewRecordButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "menuSearchResult" as const;

export interface MenuSearchResultProps extends ComponentProps<"span"> {
    entry: MenuNode;
    highlight?: string;
    // Given, the row has ZK's star: whether the entry is a favourite, and toggling it.
    favourite?: boolean;
    onFavouriteToggle?: () => void;
    // Given, a window's row has ZK's "+", opening it on a new record.
    onNewRecord?: () => void;
}

// One row of the menu search: the entry's icon and name, the searched text highlighted in it,
// ZK's "+" for a window, and the favourite star. The "+" has a fixed-width, bordered slot on every
// row, empty when the entry isn't a window, so the stars line up.
const DefaultMenuSearchResult = ({ className, entry, highlight = "", favourite, onFavouriteToggle, onNewRecord, ...rest }: MenuSearchResultProps) => {
    return (
        <span {...rest} className={"menuSearchResult" + (className ? " " + className : "")}>
            <MenuIcon action={entry.action} />
            <span className="menuSearchResult-name">
                {highlightParts(entry.name, highlight).map((part, i) => part.match
                    ? <mark key={i} className="menuSearchResult-match">{part.text}</mark>
                    : part.text)}
            </span>
            <span className="menuSearchResult-tools">
                {onNewRecord && <span className="menuSearchResult-new">
                    {entry.action === MENU_ACTION.window && <NewRecordButton onNewRecord={onNewRecord} />}
                </span>}
                {onFavouriteToggle && <FavouriteStar favourite={!!favourite} onFavouriteToggle={onFavouriteToggle} />}
            </span>
        </span>
    )
}

const MenuSearchResult = (props: MenuSearchResultProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuSearchResult}
        props={props}
    />
}

MenuSearchResult.key = KEY;
MenuSearchResult.Default = DefaultMenuSearchResult;

export default MenuSearchResult;

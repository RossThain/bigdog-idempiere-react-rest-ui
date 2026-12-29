import './favouriteStar.css'
import type {ComponentProps} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "favouriteStar" as const;

export interface FavouriteStarProps extends ComponentProps<"button"> {
    favourite: boolean;
    onFavouriteToggle: () => void;
}

// ZK's star on a menu search row: filled for a favourite. Pressing it adds the entry to the
// favourites or takes it off, without opening it.
const DefaultFavouriteStar = ({ className, favourite, onFavouriteToggle, onClick, ...rest }: FavouriteStarProps) =>
    <button type="button" {...rest}
            className={KEY + (favourite ? " on" : "") + (className ? " " + className : "")}
            title={favourite ? t("Remove from favourites") : t("Add to favourites")} aria-pressed={favourite}
            onClick={(event) => {
                event.stopPropagation();
                onClick?.(event);
                onFavouriteToggle();
            }}>
        <IIcon glyph={favourite ? GLYPH.star : GLYPH.starOutline} />
    </button>;

const FavouriteStar = (props: FavouriteStarProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFavouriteStar}
        props={props}
    />
}

FavouriteStar.key = KEY;
FavouriteStar.Default = DefaultFavouriteStar;

export default FavouriteStar;

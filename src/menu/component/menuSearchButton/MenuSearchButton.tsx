import './menuSearchButton.css'
import type {ComponentProps} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "menuSearchButton" as const;

export interface MenuSearchButtonProps extends ComponentProps<"span"> {
    // Closes the results rather than opening them, on a small screen they cover.
    closes?: boolean;
}

// The search button over the right end of the menu search box, as ZK's bandbox.
const DefaultMenuSearchButton = ({ className, closes, ...rest }: MenuSearchButtonProps) =>
    <span aria-hidden="true" {...rest} className={"menuSearchButton" + (className ? " " + className : "")}>
        <IIcon glyph={closes ? GLYPH.times : GLYPH.search} />
    </span>;

const MenuSearchButton = (props: MenuSearchButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuSearchButton}
        props={props}
    />
}

MenuSearchButton.key = KEY;
MenuSearchButton.Default = DefaultMenuSearchButton;

export default MenuSearchButton;

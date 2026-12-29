import './menuTreeButton.css'
import type {ComponentProps} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "menuTreeButton" as const;

export interface MenuTreeButtonProps extends ComponentProps<"button"> {
    // The popup is showing.
    open?: boolean;
}

// ZK's small header button that opens the menu tree: a blue square with the sitemap icon.
const DefaultMenuTreeButton = ({ className, open, ...rest }: MenuTreeButtonProps) =>
    <button type="button" title={`${t("Menu")} Alt+M`} aria-label={t("Menu")} {...rest} aria-expanded={open}
        className={"menuTreeButton" + (open ? " open" : "") + (className ? " " + className : "")}>
        <IIcon glyph={GLYPH.sitemap} />
    </button>;

const MenuTreeButton = (props: MenuTreeButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuTreeButton}
        props={props}
    />
}

MenuTreeButton.key = KEY;
MenuTreeButton.Default = DefaultMenuTreeButton;

export default MenuTreeButton;

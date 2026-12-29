import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import {menuKind, type MenuKind} from "../../domain/menuTree";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "menuIcon" as const;

const KIND_GLYPH: Record<MenuKind, typeof GLYPH[keyof typeof GLYPH]> = {
    report: GLYPH.report,
    process: GLYPH.process,
    workflow: GLYPH.workflow,
    form: GLYPH.form,
    info: GLYPH.info,
    window: GLYPH.window,
};

export interface MenuIconProps {
    // The menu entry's action (`MENU_ACTION`).
    action?: string;
}

// The icon ZK shows before a menu entry, by what the entry opens.
const DefaultMenuIcon = ({ action }: MenuIconProps) =>
    <IIcon className="menuIcon" glyph={KIND_GLYPH[menuKind(action)]} />;

const MenuIcon = (props: MenuIconProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuIcon}
        props={props}
    />
}

MenuIcon.key = KEY;
MenuIcon.Default = DefaultMenuIcon;

export default MenuIcon;

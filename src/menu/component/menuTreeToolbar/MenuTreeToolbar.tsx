import './menuTreeToolbar.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "menuTreeToolbar" as const;

export interface MenuTreeToolbarProps extends ComponentProps<"div"> {}

// The row of tools along the bottom of the menu tree popup.
const DefaultMenuTreeToolbar = ({ className, ...rest }: MenuTreeToolbarProps) =>
    <div {...rest} className={"menuTreeToolbar" + (className ? " " + className : "")} />;

const MenuTreeToolbar = (props: MenuTreeToolbarProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuTreeToolbar}
        props={props}
    />
}

MenuTreeToolbar.key = KEY;
MenuTreeToolbar.Default = DefaultMenuTreeToolbar;

export default MenuTreeToolbar;

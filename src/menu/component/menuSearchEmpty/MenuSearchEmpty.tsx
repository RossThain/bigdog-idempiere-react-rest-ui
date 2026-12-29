import './menuSearchEmpty.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "menuSearchEmpty" as const;

export interface MenuSearchEmptyProps extends ComponentProps<"li"> {}

// The line in the menu search results when nothing matches.
const DefaultMenuSearchEmpty = ({ className, children = t("No Records found"), ...rest }: MenuSearchEmptyProps) =>
    <li {...rest} className={"menuSearchEmpty" + (className ? " " + className : "")}>{children}</li>;

const MenuSearchEmpty = (props: MenuSearchEmptyProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuSearchEmpty}
        props={props}
    />
}

MenuSearchEmpty.key = KEY;
MenuSearchEmpty.Default = DefaultMenuSearchEmpty;

export default MenuSearchEmpty;

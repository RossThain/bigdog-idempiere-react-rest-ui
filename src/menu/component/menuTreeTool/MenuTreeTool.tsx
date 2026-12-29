import './menuTreeTool.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "menuTreeTool" as const;

export interface MenuTreeToolProps extends ComponentProps<"button"> {
    // A toggle that is on.
    pressed?: boolean;
}

// One tool in the menu tree popup's toolbar: text or an icon, shown pressed when on.
const DefaultMenuTreeTool = ({ className, pressed, ...rest }: MenuTreeToolProps) =>
    <button type="button" {...rest} aria-pressed={pressed}
        className={"menuTreeTool" + (pressed ? " pressed" : "") + (className ? " " + className : "")} />;

const MenuTreeTool = (props: MenuTreeToolProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuTreeTool}
        props={props}
    />
}

MenuTreeTool.key = KEY;
MenuTreeTool.Default = DefaultMenuTreeTool;

export default MenuTreeTool;

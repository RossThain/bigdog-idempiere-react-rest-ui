import './menuKindFilter.css'
import type {ComponentProps} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import MenuTreeTool from "../menuTreeTool/MenuTreeTool";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "menuKindFilter" as const;

export interface MenuKindFilterProps extends ComponentProps<"div"> {
    // The list of options is showing.
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

// The menu tree's filter, as ZK's `MenuTreeFilterPanel`: a tool that shows its options (`children`) above it.
const DefaultMenuKindFilter = ({ className, open, onOpenChange, children, ...rest }: MenuKindFilterProps) =>
    <div {...rest} className={"menuKindFilter" + (className ? " " + className : "")}>
        <MenuTreeTool pressed={open} aria-label={t("Filter")} aria-expanded={open} onClick={() => onOpenChange(!open)}>
            <IIcon glyph={GLYPH.preference} />
        </MenuTreeTool>
        {open && <div className="menuKindFilter-list">{children}</div>}
    </div>;

const MenuKindFilter = (props: MenuKindFilterProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuKindFilter}
        props={props}
    />
}

MenuKindFilter.key = KEY;
MenuKindFilter.Default = DefaultMenuKindFilter;

export default MenuKindFilter;

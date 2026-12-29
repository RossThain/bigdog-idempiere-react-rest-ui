import './menuSearchTabs.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "menuSearchTabs" as const;

export type MenuSearchTab = "menu" | "search";

export interface MenuSearchTabsProps extends ComponentProps<"div"> {
    selected: MenuSearchTab;
    onTabSelect: (tab: MenuSearchTab) => void;
}

const TABS: { tab: MenuSearchTab; label: string }[] = [{ tab: "menu", label: "Menu" }, { tab: "search", label: "Search" }];

// The tab box over the global search's results, as ZK's: Menu (menu entries) and Search (records).
const DefaultMenuSearchTabs = ({ className, selected, onTabSelect, ...rest }: MenuSearchTabsProps) =>
    <div role="tablist" {...rest} className={"menuSearchTabs" + (className ? " " + className : "")}>
        {TABS.map(({ tab, label }) =>
            <button key={tab} type="button" role="tab" aria-selected={tab === selected}
                    className={"menuSearchTabs-tab" + (tab === selected ? " selected" : "")}
                    onClick={() => onTabSelect(tab)}>{t(label)}</button>)}
    </div>;

const MenuSearchTabs = (props: MenuSearchTabsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuSearchTabs}
        props={props}
    />
}

MenuSearchTabs.key = KEY;
MenuSearchTabs.Default = DefaultMenuSearchTabs;

export default MenuSearchTabs;

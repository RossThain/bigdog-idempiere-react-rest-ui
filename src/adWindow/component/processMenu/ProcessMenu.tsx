import type {ComponentProps} from "react";
import IToolbarMenu, {type IToolbarMenuItem} from "../../../components/toolbar/IToolbarMenu";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "processMenu" as const;

export type ProcessMenuItem = IToolbarMenuItem;

export interface ProcessMenuProps extends Omit<ComponentProps<"span">, "title"> {
    items: ProcessMenuItem[];
}

// ZK's Process button (ProcessButtonPopup): a gear that opens a menu of the tab's toolbar buttons,
// under it from its left edge. Disabled when the tab has none to show.
const DefaultProcessMenu = ({ items, ...rest }: ProcessMenuProps) =>
    <IToolbarMenu {...rest} title={t("Process")} icon={<IIcon glyph={GLYPH.process} />} items={items} />;

const ProcessMenu = (props: ProcessMenuProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessMenu}
        props={props}
    />
}

ProcessMenu.key = KEY;
ProcessMenu.Default = DefaultProcessMenu;

export default ProcessMenu;

import './favouritesPanel.css'
import {useState} from "react";
import IContextMenu, {type IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ITree from "../../../components/tree/ITree";
import ITreeItem from "../../../components/tree/ITreeItem";
import useMenu, {useLoadMenu} from "../../domain/useMenu";
import MenuIcon from "../menuIcon/MenuIcon";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import type {GadgetProps} from "../../../registry/gadgets";
import {useOpenEntry} from "../../../registry/openers";
import {t} from "../../../registry/translate";

const KEY = "favouritesPanel" as const;

// A dashboard gadget (/zul/favourites.zul); the panel around it shows its name.
export interface FavouritesPanelProps extends Partial<GadgetProps> {
    className?: string;
}

// ZK's Favourites panel (DPFavourites): the user's favourite entries, in their order, that the
// role's menu has. ZK's folders and dragging aren't here; the menu search's star adds and removes,
// and a right click's Delete removes.
const DefaultFavouritesPanel = ({ className }: FavouritesPanelProps) => {
    useLoadMenu();
    const openEntry = useOpenEntry();
    const leaves = useMenu((state) => state.leaves);
    const nodes = useMenu((state) => state.favourites.nodes);
    const opened = useMenu((state) => state.opened);
    const toggleFavourite = useMenu((state) => state.toggleFavourite);
    const [ menu, setMenu ] = useState<{ at: IContextMenuPoint; menuId: number }>();
    const byId = new Map(leaves.map((entry) => [entry.id, entry]));
    const entries = nodes.flatMap((node) => byId.get(node.menuId) ?? []);

    return (
        <div className={KEY + (className ? " " + className : "")}>
            {entries.length === 0
                ? <p className="favouritesPanel-empty">{t("Add an entry with the star in the menu search.")}</p>
                : <ITree className="favouritesPanel-entries" aria-label={t("Favourites")}>
                    {entries.map((entry) =>
                        <ITreeItem key={entry.id} label={entry.name} title={entry.description}
                                   icon={<MenuIcon action={entry.action} />}
                                   onContextMenu={(event) => {
                                       event.preventDefault();
                                       setMenu({ at: { x: event.clientX, y: event.clientY }, menuId: entry.id });
                                   }}
                                   onActivate={() => { opened(entry); openEntry?.(entry); }} />)}
                </ITree>}
            {menu && <IContextMenu at={menu.at} onClose={() => setMenu(undefined)}
                                   items={[{ key: "delete", label: t("Delete"), icon: <IIcon glyph={GLYPH.trash} />, onClick: () => toggleFavourite(menu.menuId) }]} />}
        </div>
    )
}

const FavouritesPanel = (props: FavouritesPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFavouritesPanel}
        props={props}
    />
}

FavouritesPanel.key = KEY;
FavouritesPanel.Default = DefaultFavouritesPanel;

export default FavouritesPanel;

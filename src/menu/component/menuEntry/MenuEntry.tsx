import ITreeItem from "../../../components/tree/ITreeItem";
import {MENU_ACTION, type MenuNode} from "../../../rest/types";
import type {OpenOptions} from "../../../registry/openers";
import NewRecordButton from "../newRecordButton/NewRecordButton";
import {isFolder} from "../../domain/menuTree";
import MenuIcon from "../menuIcon/MenuIcon";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "menuEntry" as const;

export interface MenuEntryProps {
    node: MenuNode;
    expanded: ReadonlySet<number>;
    selectedId?: number;
    onExpandChange: (id: number, expanded: boolean) => void;
    onOpen: (node: MenuNode, options?: OpenOptions) => void;
}

// One menu entry, and the entries under it when it is an open folder.
const DefaultMenuEntry = ({ node, expanded, selectedId, onExpandChange, onOpen }: MenuEntryProps) => {
    if(!isFolder(node)) {
        return <ITreeItem label={node.name} title={node.description} className={"menuEntry action-" + node.action}
            icon={<MenuIcon action={node.action} />} selected={node.id === selectedId}
            actions={node.action === MENU_ACTION.window
                && <NewRecordButton onNewRecord={() => onOpen(node, { newRecord: true })} />}
            onActivate={() => onOpen(node)} />
    }
    return (
        <ITreeItem label={node.name} title={node.description} className="menuEntry"
            expanded={expanded.has(node.id)} onExpandChange={(open) => onExpandChange(node.id, open)}>
            {node.children.map((child) =>
                <MenuEntry key={child.id} node={child} expanded={expanded} selectedId={selectedId}
                    onExpandChange={onExpandChange} onOpen={onOpen} />)}
        </ITreeItem>
    )
}

const MenuEntry = (props: MenuEntryProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuEntry}
        props={props}
    />
}

MenuEntry.key = KEY;
MenuEntry.Default = DefaultMenuEntry;

export default MenuEntry;

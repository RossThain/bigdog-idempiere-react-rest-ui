import './iTree.css'
import {type ComponentProps, type CSSProperties, type ReactNode, use, useEffect, useRef} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";
import {TreeDepth} from "./treeDepth";

const KEY = "iTreeItem" as const;

// One node of a tree. A folder when `expanded` is given: clicking it toggles its children (the
// ITreeItems passed as children). Otherwise a leaf: clicking it calls `onActivate`. `icon` goes
// before the label; a `selected` item is highlighted and scrolled into view.
export interface ITreeItemProps extends ComponentProps<"li"> {
    label: ReactNode;
    icon?: ReactNode;
    expanded?: boolean;
    selected?: boolean;
    onExpandChange?: (expanded: boolean) => void;
    onActivate?: () => void;
    // Small buttons at the right of an entry (not a folder), outside its label's button.
    actions?: ReactNode;
}

const DefaultITreeItem = ({ className, label, icon, expanded, selected, onExpandChange, onActivate, actions, children, ...rest }: ITreeItemProps) => {
    const depth = use(TreeDepth);
    const button = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if(selected) button.current?.scrollIntoView({ block: "nearest" });
    }, [selected]);

    const folder = expanded !== undefined;
    const appliedClass = KEY
        + (folder ? " folder" : "")
        + (expanded ? " expanded" : "")
        + (selected ? " selected" : "")
        + (className ? " " + className : "");

    const onClick = () => {
        if(folder) onExpandChange?.(!expanded);
        else onActivate?.();
    }

    return (
        <li role="treeitem" aria-expanded={folder ? expanded : undefined} aria-selected={folder ? undefined : !!selected}
            {...rest} className={appliedClass}>
            <button ref={button} type="button" className="iTreeItem-label" onClick={onClick}
                style={{ "--tree-depth": depth } as CSSProperties}>
                {folder && <IIcon className="iTreeItem-marker" glyph={expanded ? GLYPH.caretDown : GLYPH.caretRight} />}
                {icon}
                <span className="iTreeItem-text">{label}</span>
            </button>
            {actions && !folder && <span className="iTreeItem-actions">{actions}</span>}
            {expanded && <ul role="group" className="iTreeItem-group">
                <TreeDepth value={depth + 1}>{children}</TreeDepth>
            </ul>}
        </li>
    )
}

const ITreeItem = (props: ITreeItemProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITreeItem}
        props={props}
    />
}

ITreeItem.key = KEY;
ITreeItem.Default = DefaultITreeItem;

export default ITreeItem;

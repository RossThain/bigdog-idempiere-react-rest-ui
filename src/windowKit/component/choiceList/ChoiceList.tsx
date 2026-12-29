import './choiceList.css'
import type {DragEvent, KeyboardEvent, ReactNode} from "react";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import useMenuEvent from "../../domain/useMenuEvent";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "choiceList" as const;

export interface Choice {
    id: number;
    name: string;
    description?: string;
}

export interface ChoiceListProps {
    title: string;
    // On the right of the title.
    buttons?: ReactNode;
    items: Choice[];
    // They can be looked at only.
    readOnly?: boolean;
    selected: number[];
    onSelectedChange: (ids: number[]) => void;
    // A double click.
    onItemOpen?: (id: number) => void;
    // A right click on one, where it has a menu.
    onItemMenu?: (id: number, at: IContextMenuPoint) => void;
    // One of this list's items starts being dragged.
    onItemDrag: (id: number) => void;
    // One is dropped here, on the item given, or below them all.
    onItemDrop: (before?: number) => void;
}

// One of the two lists of a choice, as ZK's Customize has them: several can be selected, each click adding or
// removing one, and they can be dragged.
const DefaultChoiceList = ({ title, buttons, items, readOnly, selected, onSelectedChange, onItemOpen, onItemMenu, onItemDrag, onItemDrop }: ChoiceListProps) => {
    const toggle = (id: number) => {
        if(!readOnly) onSelectedChange(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id]);
    };
    const drop = (event: DragEvent, before?: number) => {
        event.preventDefault();
        event.stopPropagation();
        if(!readOnly) onItemDrop(before);
    };
    const onKeyDown = (event: KeyboardEvent, id: number) => {
        if(event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        toggle(id);
    };
    // One handler for them all: the item clicked is found from the event.
    const onContextMenu = useMenuEvent(onItemMenu && !readOnly ? (at) => {
        const id = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>(`.${KEY}-item`)?.dataset.id;
        if(id) onItemMenu(Number(id), at);
    } : undefined);
    return (
        <div className={KEY}>
            <div className={KEY + "-head"}>
                <span>{title}</span>
                {buttons && <span className={KEY + "-buttons"}>{buttons}</span>}
            </div>
            <ul className={KEY + "-items"} role="listbox" aria-label={title} aria-multiselectable aria-disabled={readOnly} onContextMenu={onContextMenu}
                onDragOver={(event) => event.preventDefault()} onDrop={(event) => drop(event)}>
                {items.map((item) =>
                    <li key={item.id} data-id={item.id} role="option" aria-selected={selected.includes(item.id)} tabIndex={0} draggable={!readOnly}
                        title={item.description} className={KEY + "-item" + (selected.includes(item.id) ? " selected" : "")}
                        onClick={() => toggle(item.id)} onDoubleClick={() => !readOnly && onItemOpen?.(item.id)}
                        onKeyDown={(event) => onKeyDown(event, item.id)}
                        onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = "move";
                            // Firefox drags nothing without data.
                            event.dataTransfer.setData("text/plain", item.name);
                            onItemDrag(item.id);
                        }}
                        onDrop={(event) => drop(event, item.id)}>{item.name}</li>)}
            </ul>
        </div>
    );
}

const ChoiceList = (props: ChoiceListProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultChoiceList}
        props={props}
    />
}

ChoiceList.key = KEY;
ChoiceList.Default = DefaultChoiceList;

export default ChoiceList;

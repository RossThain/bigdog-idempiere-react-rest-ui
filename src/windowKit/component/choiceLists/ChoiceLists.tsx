import './choiceLists.css'
import {useRef, useState, type ReactNode} from "react";
import IButton from "../../../components/button/IButton";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import {moveAcross, moveWithin} from "../../domain/gridLayout";
import ChoiceList, {type Choice} from "../choiceList/ChoiceList";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "choiceLists" as const;

export interface ChoiceListsProps {
    // Everything there is to choose from; those not chosen are listed by name.
    items: Choice[];
    // The ones chosen, in order.
    chosen: number[];
    onChosenChange: (ids: number[]) => void;
    availableTitle?: string;
    chosenTitle: string;
    // They are all chosen, and only put in order.
    orderOnly?: boolean;
    // The order means nothing: no buttons to change it.
    unordered?: boolean;
    readOnly?: boolean;
    // A right click on a chosen one, where it has a menu.
    onChosenMenu?: (id: number, at: IContextMenuPoint) => void;
    // More buttons over the chosen ones, given the ones selected there.
    chosenButtons?: (selected: number[]) => ReactNode;
}

// Two lists to choose from one into the other, as ZK's Customize, sort tabs and Manage Gadgets have them: with the
// buttons, a double click or dragging. The chosen ones are also put in order.
const DefaultChoiceLists = ({ items, chosen, onChosenChange, availableTitle = "Available", chosenTitle, orderOnly, unordered, readOnly,
                         onChosenMenu, chosenButtons }: ChoiceListsProps) => {
    const [ ticked, setTicked ] = useState<number[]>([]);
    const dragged = useRef<number>(undefined);
    const available = items.filter((item) => !chosen.includes(item.id)).sort((a, b) => a.name.localeCompare(b.name));
    const availableIds = available.map((item) => item.id);
    const availableTicked = ticked.filter((id) => availableIds.includes(id));
    const chosenTicked = ticked.filter((id) => chosen.includes(id));
    const add = (ids: number[], before?: number) => { onChosenChange(moveAcross(availableIds, chosen, ids, before).to); setTicked([]); };
    const remove = (ids: number[]) => { onChosenChange(chosen.filter((id) => !ids.includes(id))); setTicked([]); };
    const dropOnChosen = (before?: number) => {
        const id = dragged.current;
        if(id === undefined || id === before) return;
        onChosenChange(moveAcross([id], chosen.filter((other) => other !== id), [id], before).to);
    };
    const button = (title: string, glyph: Glyph, ids: number[], onClick: () => void) =>
        <IDialogButton buttonType={IButton.type.Muted} title={title} aria-label={title} disabled={readOnly || ids.length === 0} onClick={onClick}>
            <IIcon glyph={glyph} />
        </IDialogButton>;
    return (
        <div className={KEY}>
            {!orderOnly &&
                <ChoiceList title={availableTitle} items={available} readOnly={readOnly} selected={availableTicked}
                            onSelectedChange={(ids) => setTicked([...chosenTicked, ...ids])}
                            onItemOpen={(id) => add([id])}
                            onItemDrag={(id) => { dragged.current = id; }}
                            onItemDrop={() => dragged.current !== undefined && remove([dragged.current])}
                            // ZK puts what is added where the selected one is, else first; here, at the end.
                            buttons={button("Add", GLYPH.caretRight, availableTicked, () => add(availableTicked, chosenTicked[0]))} />}
            <ChoiceList title={chosenTitle} selected={chosenTicked} readOnly={readOnly}
                        items={chosen.flatMap((id) => items.find((item) => item.id === id) ?? [])}
                        onSelectedChange={(ids) => setTicked([...availableTicked, ...ids])}
                        onItemOpen={orderOnly ? undefined : (id) => remove([id])} onItemMenu={onChosenMenu}
                        onItemDrag={(id) => { dragged.current = id; }} onItemDrop={dropOnChosen}
                        buttons={<>
                            {chosenButtons?.(chosenTicked)}
                            {!orderOnly && button("Remove", GLYPH.caretLeft, chosenTicked, () => remove(chosenTicked))}
                            {!unordered && button("Move up", GLYPH.caretUp, chosenTicked, () => onChosenChange(moveWithin(chosen, chosenTicked, -1)))}
                            {!unordered && button("Move down", GLYPH.caretDown, chosenTicked, () => onChosenChange(moveWithin(chosen, chosenTicked, 1)))}
                        </>} />
        </div>
    );
}

const ChoiceLists = (props: ChoiceListsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultChoiceLists}
        props={props}
    />
}

ChoiceLists.key = KEY;
ChoiceLists.Default = DefaultChoiceLists;

export default ChoiceLists;

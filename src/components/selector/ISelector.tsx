import './iSelector.css'
import {type ChangeEvent, type ComponentProps, type FocusEvent, type KeyboardEvent, type MouseEvent, useId, useRef, useState} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";
import IInput from "../input/IInput";
import usePopupPlace from "../overlay/usePopupPlace";
import ISelectorList from "./ISelectorList";
import ISelectorOption from "./ISelectorOption";

const KEY = "iSelector" as const;

// A dropdown like ZK's combobox: a text box you can type in, with an arrow button that opens the
// list. Typing suggests the first option that starts with your text: the rest of its name is shown
// selected after the cursor, so typing on replaces it, and it is highlighted in the list. Text that
// matches nothing keeps the last suggestion. Leaving the box (or Enter) chooses the suggestion, so
// only an option can be chosen. Emptying the box, or typing nothing that ever matched, puts the
// chosen option back. The list floats over the page, as ZK's popup, so a scrolling container
// can't cut it off: as wide as its longest option, never narrower than the box, below the box or
// above it when there is more room there.
// `className` goes on the wrapper; every other prop goes on the text box (an IInput).
export interface ISelectorProps extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "onSelect"> {
    options?: unknown[];
    // The chosen option's index, or -1 for none. Leave it out to let the selector keep its own.
    selectedIndex?: number;
    optionToString?(option: unknown): string;
    onSelect?(option: unknown, index: number): void;
    // The box's text, for one that takes any text and not only an option's: typing then suggests nothing,
    // and leaving it keeps what was typed.
    text?: string;
    onTextChange?(text: string): void;
}

const DefaultISelector = ({ className, options = [], selectedIndex, optionToString, onSelect, text: ownText, onTextChange,
                              onChange, onKeyDown, onBlur, disabled, ref, ...rest }: ISelectorProps) => {
    const [ ownIndex, setOwnIndex ] = useState(-1);
    const selected = selectedIndex ?? ownIndex;
    // What the user has typed (with the suggestion's completion), or null to show the chosen option.
    const [ typed, setTyped ] = useState<string | null>(null);
    const [ open, setOpen ] = useState(false);
    const [ active, setActive ] = useState(-1);
    const input = useRef<HTMLInputElement | null>(null);
    const box = useRef<HTMLSpanElement>(null);
    const list = usePopupPlace<HTMLUListElement>(open, box, options.length);
    const listId = useId();

    const nameOf = (index: number) => {
        const option = options[index];
        if(option == null) return "";
        return optionToString ? optionToString(option) : String(option);
    }

    const close = () => {
        setTyped(null);
        setOpen(false);
    }

    const choose = (index: number) => {
        if(index >= 0 && index !== selected) {
            setOwnIndex(index);
            onSelect?.(options[index], index);
        }
        close();
    }

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        onChange?.(e);
        const text = e.target.value;
        if(onTextChange) {
            onTextChange(text);
            return;
        }
        const lower = text.toLowerCase();
        const match = text ? options.findIndex((_, i) => nameOf(i).toLowerCase().startsWith(lower)) : -1;
        // Only completes when adding text: Backspace removes the completion rather than restoring it.
        const inserting = (e.nativeEvent as InputEvent).inputType?.startsWith("insert");
        if(match >= 0 && inserting) {
            // Written to the box here, not after render: the completed text is often the same as
            // last time, so React wouldn't render and the selection would be lost. Selected
            // backwards, so the cursor stays after what was typed and typing on replaces the rest.
            const name = nameOf(match);
            const completed = text + name.slice(text.length);
            e.target.value = completed;
            e.target.setSelectionRange(text.length, completed.length, "backward");
            setTyped(completed);
        } else {
            setTyped(text);
        }
        // Text that matches nothing keeps the last suggestion, as ZK does.
        if(match >= 0 || text === "") setActive(match);
        setOpen(text !== "");
    }

    const move = (by: number) => {
        if(!open) {
            setOpen(true);
            setActive(selected);
            return;
        }
        if(options.length) setActive((Math.max(active, by > 0 ? -1 : 0) + by + options.length) % options.length);
    }

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(e);
        if(e.defaultPrevented) return;
        switch(e.key) {
            case "ArrowDown": e.preventDefault(); move(1); break;
            case "ArrowUp": e.preventDefault(); move(-1); break;
            case "Enter":
                if(open || typed !== null) {
                    e.preventDefault();
                    choose(active);
                }
                break;
            case "Escape":
                if(open || typed !== null) {
                    e.preventDefault();
                    close();
                }
                break;
        }
    }

    // Leaving the box after typing chooses the suggestion.
    const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
        onBlur?.(e);
        e.target.inputMode = "";
        if(typed) choose(active);
        else close();
    }

    // The arrow opens the list with the text box focused, as ZK does. mousedown, so focus stays put.
    const toggle = (e: MouseEvent) => {
        e.preventDefault();
        if(disabled) return;
        // On a touch screen the list alone, without the keyboard, which only tapping the box brings up.
        if(input.current && document.activeElement !== input.current) input.current.inputMode = "none";
        input.current?.focus();
        input.current?.select();
        if(open) {
            close();
        } else {
            setActive(selected);
            setOpen(true);
        }
    }

    const appliedClass = KEY + (open ? " open" : "") + (disabled ? " disabled" : "") + (className ? " " + className : "");
    return (
        <span ref={box} className={appliedClass}>
            <IInput
                {...rest}
                ref={(element) => {
                    input.current = element;
                    if(typeof ref === "function") ref(element);
                    else if(ref) ref.current = element;
                }}
                className="iSelector-input"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="both"
                aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
                autoComplete="off"
                disabled={disabled}
                value={onTextChange ? ownText ?? "" : typed ?? nameOf(selected)}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onBlur={handleBlur}
            />
            <span className="iSelector-button" aria-hidden="true" onMouseDown={toggle}>
                <span className="iSelector-arrow" />
            </span>
            {open && <ISelectorList ref={list} id={listId} className="floating">
                {options.map((_, i) =>
                    <ISelectorOption key={i} id={`${listId}-${i}`} active={i === active} selected={i === selected}
                        onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>
                        {nameOf(i)}
                    </ISelectorOption>)}
            </ISelectorList>}
        </span>
    )
}

const ISelector = (props: ISelectorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultISelector}
        props={props}
    />
}

ISelector.key = KEY;
ISelector.Default = DefaultISelector;

export default ISelector;

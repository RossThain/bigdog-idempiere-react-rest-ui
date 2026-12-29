import './iSelector.css'
import {type ComponentProps, type MouseEvent, useEffect, useRef} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iSelectorOption" as const;

// One option in an ISelectorList. `active` is the one the mouse or arrow keys are on, `selected` the
// chosen one. Pressing it doesn't take focus from the selector's text box.
export interface ISelectorOptionProps extends ComponentProps<"li"> {
    active?: boolean;
    selected?: boolean;
}

const DefaultISelectorOption = ({ className, active, selected, onMouseDown, children, ...rest }: ISelectorOptionProps) => {
    const item = useRef<HTMLLIElement>(null);
    useEffect(() => {
        if(active) item.current?.scrollIntoView({ block: "nearest" });
    }, [active]);

    const handleMouseDown = (e: MouseEvent<HTMLLIElement>) => {
        onMouseDown?.(e);
        e.preventDefault();
    }

    const appliedClass = KEY + (active ? " active" : "") + (selected ? " selected" : "") + (className ? " " + className : "");
    return (
        <li ref={item} role="option" aria-selected={!!selected} {...rest} className={appliedClass}
            onMouseDown={handleMouseDown}>
            {children}
        </li>
    )
}

const ISelectorOption = (props: ISelectorOptionProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultISelectorOption}
        props={props}
    />
}

ISelectorOption.key = KEY;
ISelectorOption.Default = DefaultISelectorOption;

export default ISelectorOption;

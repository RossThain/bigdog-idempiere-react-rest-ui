import './calculatorPopup.css'
import {useEffect, useRef, useState, type KeyboardEvent, type RefObject} from "react";
import IButton from "../../../components/button/IButton";
import IInput from "../../../components/input/IInput";
import usePopupPlace from "../../../components/overlay/usePopupPlace";
import {calculate} from "../../domain/calculate";
import {decimalSeparator, plainNumber} from "../../domain/parseValue";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "calculatorPopup" as const;

export interface CalculatorPopupProps {
    // The field's box, which it opens under.
    box: RefObject<HTMLElement | null>;
    // What it starts with: the field's number as text.
    text: string;
    // Whole numbers only.
    integral: boolean;
    locale?: string;
    // =: the sum's result.
    onResult: (result: number) => void;
    onClose: () => void;
}

const MAX_LENGTH = 250;

// The calculator of a number field, as ZK's `NumberBox`: a sum typed or put together from its buttons,
// which = or Enter works out into the field. A sum that doesn't work out stays as it is.
const DefaultCalculatorPopup = ({ box, text, integral, locale, onResult, onClose }: CalculatorPopupProps) => {
    const [ sum, setSum ] = useState(text);
    const popup = usePopupPlace<HTMLDivElement>(true, box);
    const input = useRef<HTMLInputElement>(null);

    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    useEffect(() => {
        input.current?.focus();
        const onMouseDown = (event: MouseEvent) => {
            if(event.target instanceof Node && !box.current?.contains(event.target)) close.current();
        };
        document.addEventListener("mousedown", onMouseDown);
        return () => document.removeEventListener("mousedown", onMouseDown);
    }, [box]);

    const separator = decimalSeparator(locale);
    const work = () => {
        const result = calculate(sum, separator);
        if(result === undefined) return;
        const rounded = integral ? Math.round(result) : result;
        setSum(plainNumber(rounded, locale));
        onResult(rounded);
    };
    // The buttons add at the end, as ZK's.
    const add = (added: string) => () => setSum(sum + added);
    const keys: [label: string, onClick: () => void, disabled?: boolean][] = [
        ["AC", () => setSum("")], ["7", add("7")], ["8", add("8")], ["9", add("9")], ["*", add(" * ")],
        ["C", () => setSum(sum.slice(0, -1))], ["4", add("4")], ["5", add("5")], ["6", add("6")], ["/", add(" / ")],
        ["%", add(" % ")], ["1", add("1")], ["2", add("2")], ["3", add("3")], ["-", add(" - ")],
        ["$", () => undefined, true], [separator, add(separator), integral], ["0", add("0")], ["=", work], ["+", add(" + ")],
    ];
    const onKeyDown = (event: KeyboardEvent) => {
        // The form's own keys mustn't act on what is typed here.
        event.stopPropagation();
        if(event.key === "Enter" || event.key === "=") work();
        else if(event.key === "Escape" || event.key === "Tab") onClose();
        else return;
        event.preventDefault();
    };

    return (
        <div ref={popup} className={KEY} role="dialog" aria-label={t("Calculator")} onKeyDown={onKeyDown}>
            <IInput ref={input} aria-label={t("Sum")} value={sum} size={30} maxLength={MAX_LENGTH}
                    onInputChange={(typed) => setSum([...typed].filter((char) => " -/()*%+0123456789".includes(char) || char === separator).join(""))} />
            <div className={KEY + "-keys"}>
                {keys.map(([ label, onClick, disabled ]) =>
                    // Pressed, it keeps the focus in the text.
                    <IButton key={label} buttonType={IButton.type.Primary} tabIndex={-1} disabled={disabled}
                             onMouseDown={(event) => event.preventDefault()} onClick={onClick}>{label}</IButton>)}
            </div>
        </div>
    );
}

const CalculatorPopup = (props: CalculatorPopupProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultCalculatorPopup}
        props={props}
    />
}

CalculatorPopup.key = KEY;
CalculatorPopup.Default = DefaultCalculatorPopup;

export default CalculatorPopup;

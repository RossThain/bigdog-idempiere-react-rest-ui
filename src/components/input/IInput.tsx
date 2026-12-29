import './iInput.css'
import type {ChangeEvent, ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iInput" as const;

export interface IInputProps extends ComponentProps<"input"> {
    onInputChange?: (value: string) => void;
}

const DefaultIInput = ({ className, onChange, onInputChange, ...rest }: IInputProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        if(onChange) onChange(e);
        if(onInputChange) onInputChange(e.target.value);
    }
    return (
        <input
            {...rest}
            className={appliedClass}
            onChange={handleChange}
        />
    )
}

const IInput = (props: IInputProps) => {
    return (
        <ComponentRenderer
            componentKey={KEY}
            defaultComp={DefaultIInput}
            props={props}
        />
    )
}

IInput.key = KEY;
IInput.Default = DefaultIInput;

export default IInput;

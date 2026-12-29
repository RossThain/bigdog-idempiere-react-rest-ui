import './iCheckBox.css'
import {useState, type ChangeEvent, type ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iCheckBox" as const;

export interface ICheckBoxProps extends Omit<ComponentProps<"input">, "type" | "checked"> {
    isChecked?: boolean;
    onCheckChanged?: (checked: boolean) => void;
}

const DefaultICheckBox = ({ className, onCheckChanged, onChange, defaultChecked = false, isChecked, ...rest }: ICheckBoxProps) => {
    const [ checked, setChecked ] = useState(defaultChecked);

    const isControlled = isChecked !== undefined;
    const showIsChecked = isControlled ? isChecked : checked;
    const appliedClass = KEY
        + (showIsChecked ? " checked" : "")
        + (className ? " " + className : "");

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        if(!isControlled) setChecked(e.target.checked);
        if(onChange) onChange(e);
        if(onCheckChanged) onCheckChanged(e.target.checked);
    }

    return (
        <input
            {...rest}
            type="checkbox"
            className={appliedClass}
            checked={showIsChecked}
            onChange={handleChange}
        />
    )
}

const ICheckBox = (props: ICheckBoxProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultICheckBox}
        props={props}
    />
}

ICheckBox.key = KEY;
ICheckBox.Default = DefaultICheckBox;

export default ICheckBox;

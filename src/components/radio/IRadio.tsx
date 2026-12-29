import './iRadio.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iRadio" as const;

export interface IRadioProps extends Omit<ComponentProps<"input">, "type" | "checked" | "onSelect"> {
    isSelected: boolean;
    onSelect: () => void;
}

// One choice of several, of which one is selected; those of one group share a `name`.
const DefaultIRadio = ({ className, isSelected, onSelect, onChange, ...rest }: IRadioProps) =>
    <input {...rest} type="radio" className={KEY + (className ? " " + className : "")} checked={isSelected}
           onChange={(event) => {
               onChange?.(event);
               onSelect();
           }} />;

const IRadio = (props: IRadioProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIRadio}
        props={props}
    />
}

IRadio.key = KEY;
IRadio.Default = DefaultIRadio;

export default IRadio;

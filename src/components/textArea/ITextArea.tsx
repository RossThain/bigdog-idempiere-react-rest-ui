import './iTextArea.css'
import type {ChangeEvent, ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTextArea" as const;

export interface ITextAreaProps extends ComponentProps<"textarea"> {
    onTextChange?: (value: string) => void;
}

const DefaultITextArea = ({ className, onTextChange, onChange, ...rest }: ITextAreaProps) => {
    const appliedClass = KEY + (className ? " " + className : "");

    const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
        if(onChange) onChange(e);
        if(onTextChange) onTextChange(e.target.value);
    }

    return (
        <textarea
            {...rest}
            className={appliedClass}
            onChange={handleChange}
        />
    )
}

const ITextArea = (props: ITextAreaProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITextArea}
        props={props}
    />
}

ITextArea.key = KEY;
ITextArea.Default = DefaultITextArea;

export default ITextArea;

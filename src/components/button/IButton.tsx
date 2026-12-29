import './iButton.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iButton" as const;

const TYPE = {
    Primary: "primary",
    Muted: "muted",
    Inactive: "inactive",
    // Text only, like a link: the links in the header.
    Link: "link",
} as const;

export type IButtonType = typeof TYPE[keyof typeof TYPE];

export interface IButtonProps extends ComponentProps<"button"> {
    buttonType?: IButtonType;
}

const DefaultIButton = ({ className, buttonType, type = "button", children, ...rest }: IButtonProps) => {
    const compositeClass = KEY
        + (buttonType ? " " + buttonType : "")
        + (className ? " " + className : "");
    return (
        <button {...rest} type={type} className={compositeClass}>
            {children}
        </button>
    )
}

const IButton = (props: IButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIButton}
        props={props}
    />
}

IButton.key = KEY;
IButton.Default = DefaultIButton;
IButton.type = TYPE;

export default IButton;

import './iToolbar.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iToolbarButton" as const;

// A square button holding an icon, named by its `title` (which is also its tooltip). `pressed`
// shows a toggle that is on.
export interface IToolbarButtonProps extends ComponentProps<"button"> {
    pressed?: boolean;
}

const DefaultIToolbarButton = ({ className, pressed, type = "button", title, children, ...rest }: IToolbarButtonProps) => {
    const appliedClass = KEY + (pressed ? " pressed" : "") + (className ? " " + className : "");
    return (
        <button {...rest} type={type} title={title} aria-label={title} aria-pressed={pressed} className={appliedClass}>
            {children}
        </button>
    )
}

const IToolbarButton = (props: IToolbarButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIToolbarButton}
        props={props}
    />
}

IToolbarButton.key = KEY;
IToolbarButton.Default = DefaultIToolbarButton;

export default IToolbarButton;

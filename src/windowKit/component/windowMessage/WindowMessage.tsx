import './windowMessage.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "windowMessage" as const;

export interface WindowMessageProps extends ComponentProps<"p"> {}

// A message after an action that isn't an error, as ZK's status line.
const DefaultWindowMessage = ({ className, ...rest }: WindowMessageProps) =>
    <p role="status" {...rest} className={"windowMessage" + (className ? " " + className : "")} />;

const WindowMessage = (props: WindowMessageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultWindowMessage}
        props={props}
    />
}

WindowMessage.key = KEY;
WindowMessage.Default = DefaultWindowMessage;

export default WindowMessage;

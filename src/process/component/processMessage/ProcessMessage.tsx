import './processMessage.css'
import type {ComponentProps} from "react";
import {plainText} from "../../domain/plainText";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "processMessage" as const;

export interface ProcessMessageProps extends ComponentProps<"div"> {
    description?: string;
    help?: string;
}

// What a process does, over its parameters and its result, as ZK's message-parameter: its description
// in bold, then its help. The name is on the tab.
const DefaultProcessMessage = ({ className, description, help, ...rest }: ProcessMessageProps) =>
    <div {...rest} className={KEY + (className ? " " + className : "")}>
        <p className={KEY + "-description"}>{plainText(description) || t("Do you want to start the Process?")}</p>
        {help && <p className={KEY + "-help"}>{plainText(help)}</p>}
    </div>;

const ProcessMessage = (props: ProcessMessageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessMessage}
        props={props}
    />
}

ProcessMessage.key = KEY;
ProcessMessage.Default = DefaultProcessMessage;

export default ProcessMessage;

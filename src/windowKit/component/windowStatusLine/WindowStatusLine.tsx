import './windowStatusLine.css'
import {useEffect, useState, type ComponentProps} from "react";
import INotification from "../../../components/notification/INotification";
import StatusMessage from "../statusMessage/StatusMessage";
import {notificationText} from "../../domain/statusText";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "windowStatusLine" as const;

// How long an error's notification shows before it fades: ZK_ERROR_MSG_LIFETIME_MILLISECONDS's default.
const NOTIFICATION_LIFETIME = 3500;

export interface WindowStatusLineProps extends ComponentProps<"div"> {
    // What the last action did ("Inserted", "Record saved"), or why it failed.
    message?: string;
    error?: boolean;
    // Changes each time a message is set, even to the same text: an error then notifies again.
    messageKey?: unknown;
}

// The line under a window's toolbar, as ZK's status bar: the last action's message on the left, cut
// short when long, the whole of it a click away. An error also floats above it for a few seconds,
// as ZK's notification, then fades out, unless it is closed first.
const DefaultWindowStatusLine = ({ className, message, error, messageKey, ...rest }: WindowStatusLineProps) => {
    // The message whose notification has gone, and the one whose notification is fading.
    const [ dismissed, setDismissed ] = useState<unknown>();
    const [ fading, setFading ] = useState<unknown>();
    const notifying = error && message && messageKey !== undefined && dismissed !== messageKey;
    useEffect(() => {
        if(!notifying) return;
        const timer = setTimeout(() => setFading(messageKey), NOTIFICATION_LIFETIME);
        return () => clearTimeout(timer);
    }, [notifying, messageKey]);
    return (
        <div {...rest} className={"windowStatusLine" + (className ? " " + className : "")}>
            <StatusMessage message={message} error={error} />
            {notifying &&
                <INotification className={"windowStatusLine-notification" + (fading === messageKey ? " fading" : "")}
                               onClose={() => setDismissed(messageKey)}
                               // Gone once it has faded out.
                               onAnimationEnd={() => setDismissed(messageKey)}>
                    {notificationText(message)}
                </INotification>}
        </div>
    );
}

const WindowStatusLine = (props: WindowStatusLineProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultWindowStatusLine}
        props={props}
    />
}

WindowStatusLine.key = KEY;
WindowStatusLine.Default = DefaultWindowStatusLine;

export default WindowStatusLine;

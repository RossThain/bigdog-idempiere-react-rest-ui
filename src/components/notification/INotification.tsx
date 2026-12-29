import './iNotification.css'
import type {ComponentProps} from "react";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";
import ComponentRenderer from "../../registry/ComponentRenderer";
import {t} from "../../registry/translate";

const KEY = "iNotification" as const;

const TYPE = {
    Error: "error",
    Info: "info",
} as const;

export type INotificationType = typeof TYPE[keyof typeof TYPE];

export interface INotificationProps extends ComponentProps<"div"> {
    notificationType?: INotificationType;
    onClose?: () => void;
}

// A message that floats over the page for a moment, as ZK's Notification: a coloured bar on the left,
// its icon, the text and a close button. Where it floats, and for how long, is the caller's.
const DefaultINotification = ({ className, notificationType = TYPE.Error, onClose, children, ...rest }: INotificationProps) =>
    <div role={notificationType === TYPE.Error ? "alert" : "status"} {...rest}
         className={KEY + " " + notificationType + (className ? " " + className : "")}>
        <IIcon glyph={notificationType === TYPE.Error ? GLYPH.timesCircle : GLYPH.info} className={KEY + "-icon"} />
        <div className={KEY + "-text"}>{children}</div>
        {onClose &&
            <button type="button" className={KEY + "-close"} title={t("Close")} aria-label={t("Close")} onClick={onClose}>
                <IIcon glyph={GLYPH.times} />
            </button>}
    </div>;

const INotification = (props: INotificationProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultINotification}
        props={props}
    />
}

INotification.key = KEY;
INotification.Default = DefaultINotification;
INotification.type = TYPE;

export default INotification;

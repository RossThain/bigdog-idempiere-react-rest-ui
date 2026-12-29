import './statusMessage.css'
import {useState, type ComponentProps} from "react";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import {statusText} from "../../domain/statusText";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "statusMessage" as const;

export interface StatusMessageProps extends ComponentProps<"span"> {
    // What an action or a process did, or why it failed.
    message?: string;
    error?: boolean;
}

// A message as ZK's status bar shows one: a long one cut short, with " ..." after it; clicking it
// opens the whole message over it, in a window with only a close button in its title bar, that can
// be resized. Red when it is an error.
const DefaultStatusMessage = ({ className, message, error, ...rest }: StatusMessageProps) => {
    // The message whose whole text is open, so a new message closes it.
    const [ openFor, setOpenFor ] = useState<string>();
    const { shown, shortened } = statusText(message ?? "");
    const open = shortened && openFor === message;
    return (
        <span {...rest} className={KEY + (error ? " error" : "") + (className ? " " + className : "")}>
            <span role={error ? "alert" : "status"} className={KEY + "-text"}
                  onClick={shortened ? () => setOpenFor(message) : undefined}
                  title={shortened ? t("Show the whole message") : undefined}>
                {shown}{shortened && " ..."}
            </span>
            {open &&
                <IDialog role="dialog" aria-label={t("Message")} className={KEY + "-popup"}>
                    <IDialogHeading tools={<IDialogHeadingButton title={t("Close")} aria-label={t("Close")} onClick={() => setOpenFor(undefined)}>
                        <IIcon glyph={GLYPH.times} />
                    </IDialogHeadingButton>} />
                    <div className={KEY + "-full"}>{message}</div>
                </IDialog>}
        </span>
    );
}

const StatusMessage = (props: StatusMessageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultStatusMessage}
        props={props}
    />
}

StatusMessage.key = KEY;
StatusMessage.Default = DefaultStatusMessage;

export default StatusMessage;

import './fieldDialog.css'
import {useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "fieldDialog" as const;

export interface FieldDialogProps {
    className?: string;
    title: string;
    // Opens over this box, with no heading, as ZK's address and locator dialogs do over their field.
    over?: RefObject<HTMLElement | null>;
    children: ReactNode;
    error?: string;
    // Something is being read or saved: OK and Escape wait for it.
    busy?: boolean;
    okDisabled?: boolean;
    onOk: () => void;
    onClose: () => void;
    // Buttons at the footer's left.
    buttons?: ReactNode;
}

// The dialog a field's value is chosen in: its heading, what is in it, any error, and OK and Cancel.
const DefaultFieldDialog = ({ className, title, over, children, error, busy, okDisabled, onOk, onClose, buttons }: FieldDialogProps) => {
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const first = over && dialog.current?.querySelector<HTMLElement>("input:not(:disabled):not(:read-only)");
        (first ?? dialog.current)?.focus();
    }, [over]);
    // At the box's corner, moved as far as it takes to fit; again when what is in it changes.
    useLayoutEffect(() => {
        const shown = dialog.current;
        const box = over?.current?.getBoundingClientRect();
        if(!shown || !box) return;
        const place = () => {
            shown.style.left = `${Math.max(0, Math.min(box.left, window.innerWidth - shown.offsetWidth))}px`;
            shown.style.top = `${Math.max(0, Math.min(box.top, window.innerHeight - shown.offsetHeight))}px`;
        };
        place();
        const observer = new ResizeObserver(place);
        observer.observe(shown);
        return () => observer.disconnect();
    }, [over]);
    // Below what is in the dialog, which may be longer than the screen.
    useEffect(() => { if(error) dialog.current?.querySelector(".fieldDialog-error")?.scrollIntoView({ block: "nearest" }); }, [error, busy]);
    const onKeyDown = (event: KeyboardEvent) => {
        // The window under it has its own keys.
        event.stopPropagation();
        if(event.key === "Escape" && !event.defaultPrevented && !busy) onClose();
    };
    return (
        <IOverlay className={over ? KEY + "-over" : undefined}>
            <IDialog ref={dialog} tabIndex={-1} role="dialog" aria-label={title} className={KEY + (className ? " " + className : "")}
                     onKeyDown={onKeyDown}>
                {!over && <IDialogHeading>{title}</IDialogHeading>}
                <IDialogContent className={KEY + "-content"}>
                    {children}
                    {error && <IErrorMessage className={KEY + "-error"}>{error}</IErrorMessage>}
                </IDialogContent>
                <IDialogFooter>
                    <IConfirmPanel okDisabled={busy || okDisabled} onOk={onOk} onCancel={onClose}>{buttons}</IConfirmPanel>
                </IDialogFooter>
            </IDialog>
        </IOverlay>
    );
}

const FieldDialog = (props: FieldDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFieldDialog}
        props={props}
    />
}

FieldDialog.key = KEY;
FieldDialog.Default = DefaultFieldDialog;

export default FieldDialog;

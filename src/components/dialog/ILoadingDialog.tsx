import './iDialog.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";
import IOverlay from "../overlay/IOverlay";
import IDialog from "./IDialog";

const KEY = "iLoadingDialog" as const;

export interface ILoadingDialogProps extends ComponentProps<"div"> {
    // Covers only the positioned element it is in, leaving the rest of the page usable.
    inPlace?: boolean;
}

const DefaultILoadingDialog = ({ className, inPlace, children = "Loading...", ...rest }: ILoadingDialogProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    const dialog = <IDialog>
        <div role="status" {...rest} className={appliedClass}>
            <span className={KEY + "-spinner"} />
            {children}
        </div>
    </IDialog>;
    return inPlace ? <div className={KEY + "-mask"}>{dialog}</div> : <IOverlay>{dialog}</IOverlay>;
}

const ILoadingDialog = (props: ILoadingDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultILoadingDialog}
        props={props}
    />
}

ILoadingDialog.key = KEY;
ILoadingDialog.Default = DefaultILoadingDialog;

export default ILoadingDialog;

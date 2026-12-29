import './iDialog.css'
import ComponentRenderer from "../../registry/ComponentRenderer";
import IButton, {type IButtonProps} from "../button/IButton";

const KEY = "iDialogButton" as const;

export interface IDialogButtonProps extends IButtonProps {}

const DefaultIDialogButton = ({ className, ...rest }: IDialogButtonProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return <IButton {...rest} className={appliedClass} />
}

const IDialogButton = (props: IDialogButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIDialogButton}
        props={props}
    />
}

IDialogButton.key = KEY;
IDialogButton.Default = DefaultIDialogButton;

export default IDialogButton;

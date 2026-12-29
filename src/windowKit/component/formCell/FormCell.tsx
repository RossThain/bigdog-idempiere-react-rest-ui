import './formCell.css'
import type {ComponentProps} from "react";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import useMenuEvent from "../../domain/useMenuEvent";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "formCell" as const;

export interface FormCellProps extends ComponentProps<"div"> {
    // A mandatory field still empty: marked, as ZK does.
    missing?: boolean;
    // Opens the field's menu, from a right click.
    onMenu?: (at: IContextMenuPoint) => void;
}

// The cell in a record's form that holds one field's editor.
const DefaultFormCell = ({ className, missing, onMenu, ...rest }: FormCellProps) =>
    <div onContextMenu={useMenuEvent(onMenu)} {...rest} className={"formCell" + (missing ? " missing" : "") + (className ? " " + className : "")} />;

const FormCell = (props: FormCellProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFormCell}
        props={props}
    />
}

FormCell.key = KEY;
FormCell.Default = DefaultFormCell;

export default FormCell;

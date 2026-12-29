import './iForm.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iFormGrid" as const;

// Lays out IFormField rows in two columns, 40% labels (right-aligned) and 60% controls, as ZK's login
// does, so the line between them stays in one place however many rows there are.
export interface IFormGridProps extends ComponentProps<"div"> {}

const DefaultIFormGrid = ({ className, children, ...rest }: IFormGridProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    return (
        <div {...rest} className={appliedClass}>
            {children}
        </div>
    )
}

const IFormGrid = (props: IFormGridProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIFormGrid}
        props={props}
    />
}

IFormGrid.key = KEY;
IFormGrid.Default = DefaultIFormGrid;

export default IFormGrid;

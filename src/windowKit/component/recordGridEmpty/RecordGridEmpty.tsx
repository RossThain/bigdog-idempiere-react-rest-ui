import './recordGridEmpty.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "recordGridEmpty" as const;

export interface RecordGridEmptyProps extends ComponentProps<"p"> {}

// The line under a grid with no records.
const DefaultRecordGridEmpty = ({ className, ...rest }: RecordGridEmptyProps) =>
    <p {...rest} className={"recordGridEmpty" + (className ? " " + className : "")} />;

const RecordGridEmpty = (props: RecordGridEmptyProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordGridEmpty}
        props={props}
    />
}

RecordGridEmpty.key = KEY;
RecordGridEmpty.Default = DefaultRecordGridEmpty;

export default RecordGridEmpty;

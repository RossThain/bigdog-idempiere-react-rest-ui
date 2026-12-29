import './processLogLine.css'
import type {ComponentProps} from "react";
import type {ProcessLog} from "../../../rest/types";
import {formatDate} from "../../../windowKit/domain/fieldValue";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "processLogLine" as const;

export interface ProcessLogLineProps extends ComponentProps<"li"> {
    log: ProcessLog;
    locale?: string;
}

// One line of a process's log: its date, number and message, each when it has one.
const DefaultProcessLogLine = ({ className, log, locale, ...rest }: ProcessLogLineProps) =>
    <li {...rest} className={"processLogLine" + (className ? " " + className : "")}>
        {log.date && <span className="processLogLine-date">{formatDate(log.date, locale)}</span>}
        {log.number !== undefined && <span className="processLogLine-number">{log.number}</span>}
        {log.message && <span>{log.message}</span>}
    </li>;

const ProcessLogLine = (props: ProcessLogLineProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessLogLine}
        props={props}
    />
}

ProcessLogLine.key = KEY;
ProcessLogLine.Default = DefaultProcessLogLine;

export default ProcessLogLine;

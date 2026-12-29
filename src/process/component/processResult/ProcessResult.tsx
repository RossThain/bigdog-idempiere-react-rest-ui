import './processResult.css'
import type {ComponentProps} from "react";
import type {ProcessResult as Result} from "../../../rest/types";
import {plainText} from "../../domain/plainText";
import ProcessLogLine from "../processLogLine/ProcessLogLine";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "processResult" as const;

export interface ProcessResultProps extends ComponentProps<"div"> {
    result: Result;
    locale?: string;
}

// What a run gave, as ZK's process dialog shows it: the summary after "**", blue, or red when it
// failed; then the log.
const DefaultProcessResult = ({ className, result, locale, ...rest }: ProcessResultProps) => {
    const summary = plainText(result.summary) || (result.isError ? t("The process failed") : t("The process finished"));
    return (
        <div {...rest} className={"processResult" + (className ? " " + className : "")}>
            <p role={result.isError ? "alert" : "status"}
               className={"processResult-summary" + (result.isError ? " error" : "")}>** {summary}</p>
            {result.logs.length > 0 &&
                <ul className="processResult-log">
                    {result.logs.map((log, index) => <ProcessLogLine key={index} log={log} locale={locale} />)}
                </ul>}
        </div>
    )
}

const ProcessResult = (props: ProcessResultProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessResult}
        props={props}
    />
}

ProcessResult.key = KEY;
ProcessResult.Default = DefaultProcessResult;

export default ProcessResult;

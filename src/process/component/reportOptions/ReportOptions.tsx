import './reportOptions.css'
import type {ComponentProps} from "react";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import ISelector from "../../../components/selector/ISelector";
import type {PrintFormatChoice, ProcessChoices} from "../../../rest/processRuns";
import type {RunOptions} from "../../domain/useProcess";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "reportOptions" as const;

export interface ReportOptionsProps extends ComponentProps<"div"> {
    report: NonNullable<ProcessChoices["report"]>;
    options: RunOptions;
    onOptionsChange: (options: Partial<RunOptions>) => void;
}

const DEFAULT_TYPE = "";
const DEFAULT_FORMAT: PrintFormatChoice = { id: 0, name: "" };

// How a report is to come, in the panel's bottom bar as ZK's report options: its type, its print format and
// whether as a summary. Left empty, the report's own. A JasperReport has only the type.
const DefaultReportOptions = ({ className, report, options, onOptionsChange, ...rest }: ReportOptionsProps) => {
    const types = [DEFAULT_TYPE, ...report.types];
    const formats = report.printFormats && [DEFAULT_FORMAT, ...report.printFormats];
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            <label className={KEY + "-option"}>{t("View Report")}
                <ISelector className={KEY + "-type"} options={types} selectedIndex={types.indexOf(options.reportType ?? DEFAULT_TYPE)}
                           onSelect={(type) => onOptionsChange({ reportType: type === DEFAULT_TYPE ? undefined : type as string })} />
            </label>
            {formats &&
                <label className={KEY + "-option"}>{t("Print Format")}
                    <ISelector className={KEY + "-format"} options={formats} optionToString={(format) => (format as PrintFormatChoice).name}
                               selectedIndex={formats.findIndex(({ id }) => id === (options.printFormatId ?? DEFAULT_FORMAT.id))}
                               onSelect={(format) => onOptionsChange({ printFormatId: (format as PrintFormatChoice).id || undefined })} />
                </label>}
            {formats &&
                <label className={KEY + "-option"}>
                    <ICheckBox isChecked={options.isSummary} onCheckChanged={(isSummary) => onOptionsChange({ isSummary })} /> {t("Summary")}
                </label>}
        </div>
    );
}

const ReportOptions = (props: ReportOptionsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultReportOptions}
        props={props}
    />
}

ReportOptions.key = KEY;
ReportOptions.Default = DefaultReportOptions;

export default ReportOptions;

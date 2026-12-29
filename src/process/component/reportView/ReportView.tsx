import './reportView.css'
import {useEffect, useRef, type ComponentProps} from "react";
import type {ProcessFile} from "../../../rest/types";
import {isHtml, isPdf, toBlob} from "../../domain/processFile";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "reportView" as const;

export interface ReportViewProps extends ComponentProps<"div"> {
    file: ProcessFile;
}

// A file a process made: a PDF or HTML shown in the page, as ZK's report viewer does, and a link to save
// it; any other file only the link.
const DefaultReportView = ({ className, file, ...rest }: ReportViewProps) => {
    const link = useRef<HTMLAnchorElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    // The file's object URL lives as long as it is shown.
    useEffect(() => {
        const url = URL.createObjectURL(toBlob(file));
        if(link.current) link.current.href = url;
        if(frame.current) frame.current.src = url;
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return (
        <div {...rest} className={"reportView" + (className ? " " + className : "")}>
            <a ref={link} className="reportView-save" download={file.name}>{file.name}</a>
            {/* What a report's HTML holds can't run a script or reach this page. The browser shows no PDF so. */}
            {(isPdf(file) || isHtml(file)) &&
                <iframe key={file.name} ref={frame} className="reportView-frame" title={file.name} {...(isHtml(file) && { sandbox: "" })} />}
        </div>
    )
}

const ReportView = (props: ReportViewProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultReportView}
        props={props}
    />
}

ReportView.key = KEY;
ReportView.Default = DefaultReportView;

export default ReportView;

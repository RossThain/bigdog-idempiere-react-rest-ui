import './processPanel.css'
import {useState, type ComponentProps, type ReactNode} from "react";
import type {Context} from "../../../env/context";
import type {ProcessDefinition} from "../../../rest/types";
import {missingParameters, parameterResolver, parameterStates, todayText} from "../../domain/parameterValues";
import {toStoredParameters} from "../../domain/storedParameters";
import type {ProcessModel} from "../../domain/useProcess";
import JobOptions from "../jobOptions/JobOptions";
import ParameterForm from "../parameterForm/ParameterForm";
import ProcessButtons from "../processButtons/ProcessButtons";
import ProcessMessage from "../processMessage/ProcessMessage";
import ReportOptions from "../reportOptions/ReportOptions";
import SavedParameters from "../savedParameters/SavedParameters";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "processPanel" as const;

export interface ProcessPanelProps extends ComponentProps<"div"> {
    model: ProcessModel;
    definition: ProcessDefinition;
    // What the defaults and logic read besides the parameters.
    context: Context;
    // The window the process was opened in.
    windowId?: number;
    locale?: string;
    // What the run gave: it takes the parameters' place, with Parameter to go back to them.
    result?: ReactNode;
    // Buttons at the bar's left while the result shows.
    resultButtons?: ReactNode;
    // None where nothing can close it.
    onClose?: () => void;
}

// A process as its page and its dialog both show it, as ZK's AbstractProcessDialog: what it does, its
// parameters and Run as Job, then the bar with the report options, Saved Parameters, and OK and Cancel.
const DefaultProcessPanel = ({ className, model, definition, context, windowId, locale, result, resultButtons, onClose, ...rest }: ProcessPanelProps) => {
    // What must be filled is marked once OK has been pressed with it empty.
    const [ tried, setTried ] = useState(false);
    const { choices, values, options } = model;
    const { parameters } = definition;
    const resolve = parameterResolver(values, context, todayText());
    const states = parameterStates(parameters, resolve);
    const missing = missingParameters(parameters, values, states);
    const noNotification = choices.job !== undefined && options.asJob && !options.notificationType;
    const finished = result !== undefined;
    const start = () => {
        setTried(true);
        if(missing.length === 0 && !noNotification) model.run();
    };
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            <div className={KEY + "-content"}>
                <ProcessMessage description={definition.description} help={definition.help} />
                {finished
                    ? <>
                        <hr className={KEY + "-line"} />
                        {result}
                    </>
                    : <div className={KEY + "-form"}>
                        <ParameterForm processId={definition.id} windowId={windowId} parameters={parameters} values={values} states={states}
                                       readOnly={false} locale={locale} resolve={resolve} missing={tried ? missing : undefined}
                                       onValueChange={model.setValue} />
                        {choices.job && <JobOptions job={choices.job} options={options} missing={tried && noNotification} onOptionsChange={model.setOptions} />}
                    </div>}
            </div>
            <ProcessButtons finished={finished} onStart={start} onParameter={model.clearResult} onClose={onClose}
                            above={!finished && choices.report && <ReportOptions report={choices.report} options={options} onOptionsChange={model.setOptions} />}>
                {finished && resultButtons}
                {!finished && parameters.length > 0 &&
                    <SavedParameters definition={definition} options={options} onApply={model.applyRun}
                                     parameters={() => toStoredParameters(parameters, values, locale)} />}
            </ProcessButtons>
        </div>
    );
}

const ProcessPanel = (props: ProcessPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultProcessPanel}
        props={props}
    />
}

ProcessPanel.key = KEY;
ProcessPanel.Default = DefaultProcessPanel;

export default ProcessPanel;

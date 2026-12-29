import type {ComponentProps} from "react";
import type {ProcessChoices} from "../../../rest/processRuns";
import {DISPLAY_TYPE, type ProcessParameter} from "../../../rest/types";
import plainField from "../../../windowKit/domain/plainField";
import type {RunOptions} from "../../domain/useProcess";
import ParameterRow from "../parameterRow/ParameterRow";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "jobOptions" as const;

export interface JobOptionsProps extends ComponentProps<"div"> {
    job: NonNullable<ProcessChoices["job"]>;
    options: RunOptions;
    // OK was pressed with no Notification Type.
    missing: boolean;
    onOptionsChange: (options: Partial<RunOptions>) => void;
}

const RUN_AS_JOB: ProcessParameter = { ...plainField(1, "IsRunAsJob", "Run as Job", DISPLAY_TYPE.yesNo), range: false, defaultValueTo: "" };
// The list of AD_User.NotificationType.
const NOTIFICATION_TYPE: ProcessParameter = { ...plainField(2, "NotificationType", "Notification Type", DISPLAY_TYPE.list),
    referenceValueId: 344, range: false, defaultValueTo: "" };
const NONE = "X";

const named = (parameter: ProcessParameter): ProcessParameter => ({ ...parameter, name: t(parameter.name) });

// Run as Job, under a process's parameters, and how the user is told it has ended, which can't be None.
const DefaultJobOptions = ({ className, job, options, missing, onOptionsChange, ...rest }: JobOptionsProps) =>
    <div {...rest} className={KEY + (className ? " " + className : "")}>
        <ParameterRow parameter={named(RUN_AS_JOB)} values={{ IsRunAsJob: options.asJob }} readOnly={job.forced}
                      onValueChange={(_, value) => onOptionsChange({ asJob: value === true })} />
        {options.asJob &&
            <ParameterRow parameter={named(NOTIFICATION_TYPE)} leaveOut={[NONE]} readOnly={false}
                          values={{ NotificationType: options.notificationType ? { id: options.notificationType, identifier: "" } : null }}
                          state={{ displayed: true, editable: true, mandatory: true }} missing={missing ? ["NotificationType"] : undefined}
                          onValueChange={(_, value) => onOptionsChange({
                              notificationType: typeof value === "object" && value !== null ? String(value.id) : undefined })} />}
    </div>;

const JobOptions = (props: JobOptionsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultJobOptions}
        props={props}
    />
}

JobOptions.key = KEY;
JobOptions.Default = DefaultJobOptions;

export default JobOptions;

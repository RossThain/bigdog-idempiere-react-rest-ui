import './runningJobsGadget.css'
import {useCallback, useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import runEnvRequest from "../../../env/runEnvRequest";
import {useContextValue} from "../../../env/useEnv";
import {CTX} from "../../../env/context";
import {getRunningJobs, type RunningJob} from "../../../rest/process";
import type {GadgetProps} from "../../../registry/gadgets";
import useZoom from "../../../windowKit/domain/useZoom";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "runningJobsGadget" as const;

// AD_PInstance, whose records a job's link zooms to, as ZK's does (`MPInstance.Table_ID`).
const PINSTANCE_TABLE_ID = 282;

export interface RunningJobsGadgetProps extends GadgetProps {
    className?: string;
}

// ZK's Running Jobs gadget (`DPRunningJobs`, /zul/runningJobs.zul): the user's processes running in
// the background, each a link to its process audit record, then a refresh button. ZK also refreshes
// when a job starts or ends, a server event REST doesn't pass on.
const DefaultRunningJobsGadget = ({ className }: RunningJobsGadgetProps) => {
    const userId = useContextValue(CTX.userId);
    const zoom = useZoom();
    const [ jobs, setJobs ] = useState<RunningJob[]>();
    const [ error, setError ] = useState<string>();

    const refresh = useCallback(() => {
        if(typeof userId !== "number") return;
        runEnvRequest((authToken) => getRunningJobs(authToken, userId))
            .then((read) => { setJobs(read); setError(undefined); })
            .catch((e: unknown) => {
                const shown = idempiere.restError(e);
                setError(shown.message || shown.title);
            });
    }, [userId]);
    useEffect(refresh, [refresh]);

    return (
        <div className={KEY + (className ? " " + className : "")}>
            {error && <IErrorMessage>{error}</IErrorMessage>}
            {jobs?.map((job) =>
                <button key={job.id} type="button" className="runningJobsGadget-job"
                        onClick={() => void zoom({ tableId: PINSTANCE_TABLE_ID, recordId: () => job.id, isSOTrx: true })}>
                    <IIcon glyph={GLYPH.window} /> {job.processName} [{t("Created")} = {new Date(job.created).toLocaleString()}]
                </button>)}
            <button type="button" className="runningJobsGadget-refresh" title={t("Refresh")} aria-label={t("Refresh")} onClick={refresh}>
                <IIcon glyph={GLYPH.refresh} />
            </button>
        </div>
    )
}

const RunningJobsGadget = (props: RunningJobsGadgetProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRunningJobsGadget}
        props={props}
    />
}

RunningJobsGadget.key = KEY;
RunningJobsGadget.Default = DefaultRunningJobsGadget;

export default RunningJobsGadget;

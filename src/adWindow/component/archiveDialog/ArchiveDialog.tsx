import './archiveDialog.css'
import {useEffect, useRef, useState} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IDialogContent from "../../../components/dialog/IDialogContent";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import runEnvRequest from "../../../env/runEnvRequest";
import {getArchiveContent, type ArchiveEntry} from "../../../rest/archives";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "archiveDialog" as const;

export interface ArchiveDialogProps {
    title: string;
    tableName: string;
    archives: ArchiveEntry[];
    onClose: () => void;
    onError: (text: string) => void;
}

// What ZK's Archive Viewer shows from the toolbar's Archive menu: the archives, newest first, and
// the chosen one's PDF. One archived without a record can't be read over REST, so it is listed
// but not offered.
const DefaultArchiveDialog = ({ title, tableName, archives, onClose, onError }: ArchiveDialogProps) => {
    const [ chosen, setChosen ] = useState<ArchiveEntry | undefined>(archives.find((archive) => archive.recordId > 0));
    const frame = useRef<HTMLIFrameElement>(null);
    useEffect(() => {
        if(!chosen) return;
        let url: string | undefined;
        let cancelled = false;
        runEnvRequest((authToken) => getArchiveContent(authToken, tableName, chosen))
            .then((blob) => {
                if(cancelled) return;
                url = URL.createObjectURL(blob);
                if(frame.current) frame.current.src = url;
            })
            .catch((error: unknown) => { if(!cancelled) onError(String(error)); });
        return () => {
            cancelled = true;
            if(url) URL.revokeObjectURL(url);
        };
        // onError may be a new function each render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chosen, tableName]);

    return (
        <IOverlay>
            <IDialog fillsPhone role="dialog" aria-label={title} className={KEY}>
                <IDialogHeading tools={<IDialogHeadingButton title={t("Close")} onClick={onClose}>
                    <IIcon glyph={GLYPH.times} />
                </IDialogHeadingButton>}>{title}</IDialogHeading>
                <IDialogContent className={KEY + "-content"}>
                    <ul className={KEY + "-list"}>
                        {archives.map((archive) =>
                            <li key={archive.id}>
                                <button type="button" disabled={archive.recordId <= 0}
                                        className={KEY + "-entry" + (archive === chosen ? " selected" : "")}
                                        onClick={() => setChosen(archive)}>
                                    <span>{archive.name || archive.id}</span>
                                    {archive.created && <span className={KEY + "-created"}>{new Date(archive.created).toLocaleString()}</span>}
                                </button>
                            </li>)}
                    </ul>
                    {chosen && <iframe key={chosen.id} ref={frame} className={KEY + "-frame"} title={chosen.name} />}
                </IDialogContent>
            </IDialog>
        </IOverlay>
    );
}

const ArchiveDialog = (props: ArchiveDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultArchiveDialog}
        props={props}
    />
}

ArchiveDialog.key = KEY;
ArchiveDialog.Default = DefaultArchiveDialog;

export default ArchiveDialog;

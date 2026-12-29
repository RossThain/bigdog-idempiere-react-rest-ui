import './binaryDialog.css'
import {useState} from "react";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import {byteCount, imageSource, toBlob} from "../../domain/binaryContent";
import readBase64 from "../../domain/readBase64";
import saveFile from "../../domain/saveFile";
import FieldDialog from "../fieldDialog/FieldDialog";
import FileButton from "../fileButton/FileButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "binaryDialog" as const;

export interface BinaryDialogProps {
    title: string;
    // Base64, "" for none.
    content: string;
    readOnly: boolean;
    onChange: (content: string) => void;
    onClose: () => void;
}

// ZK's media dialog (WMediaDialog): a field's file, to upload, save to the computer or delete. An image
// is shown; of any other the field keeps no name or type, so only its size is.
const DefaultBinaryDialog = ({ title, content, readOnly, onChange, onClose }: BinaryDialogProps) => {
    const [ shown, setShown ] = useState(content);
    const [ error, setError ] = useState<string>();
    const source = imageSource(shown);
    const upload = (file: File) => {
        setError(undefined);
        readBase64(file).then(setShown).catch((e: unknown) => setError(String(e)));
    };
    return (
        <FieldDialog className={KEY} title={title} error={error} onOk={() => shown === content ? onClose() : onChange(shown)} onClose={onClose}>
            <div className={KEY + "-tools"}>
                <FileButton label={t("Upload")} glyph={GLYPH.fileImport} disabled={readOnly} onFile={upload} />
                <IDialogButton title={t("Delete")} aria-label={t("Delete")} disabled={readOnly || shown === ""} onClick={() => setShown("")}>
                    <IIcon glyph={GLYPH.minus} />
                </IDialogButton>
                <IDialogButton title={t("Save")} aria-label={t("Save")} disabled={shown === ""} onClick={() => saveFile(title, toBlob(shown))}>
                    <IIcon glyph={GLYPH.export} />
                </IDialogButton>
            </div>
            <div className={KEY + "-preview"}>
                {source ? <img src={source} alt={title} /> : shown === "" ? "-" : `#${byteCount(shown)}`}
            </div>
        </FieldDialog>
    );
}

const BinaryDialog = (props: BinaryDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultBinaryDialog}
        props={props}
    />
}

BinaryDialog.key = KEY;
BinaryDialog.Default = DefaultBinaryDialog;

export default BinaryDialog;

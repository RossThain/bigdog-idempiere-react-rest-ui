import './imageDialog.css'
import {useEffect, useState} from "react";
import idempiere from "idempiere-rest-client";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IInput from "../../../components/input/IInput";
import runEnvRequest from "../../../env/runEnvRequest";
import {getImageName, saveImage} from "../../../rest/images";
import type {Lookup} from "../../../rest/types";
import {imageSource} from "../../domain/binaryContent";
import readBase64 from "../../domain/readBase64";
import FieldDialog from "../fieldDialog/FieldDialog";
import FileButton from "../fileButton/FileButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "imageDialog" as const;

export interface ImageDialogProps {
    title: string;
    image: Lookup | null;
    // Null when the image was taken off.
    onChoose: (image: Lookup | null) => void;
    onClose: () => void;
}

// ZK's image dialog (WImageDialog): upload a picture in place of the field's, or Reset to have none. OK
// saves the picture. ZK's Capture, from a camera, isn't here.
const DefaultImageDialog = ({ title, image, onChoose, onClose }: ImageDialogProps) => {
    const id = Number(image?.id ?? 0);
    const [ content, setContent ] = useState(image?.data);
    const [ name, setName ] = useState("");
    const [ busy, setBusy ] = useState(false);
    const [ error, setError ] = useState<string>();
    useEffect(() => {
        if(id === 0) return;
        let cancelled = false;
        runEnvRequest((authToken) => getImageName(authToken, id)).then((read) => { if(!cancelled) setName((now) => now || read); })
            .catch(() => undefined);
        return () => { cancelled = true; };
    }, [id]);

    const upload = (file: File) => {
        setError(undefined);
        readBase64(file).then((read) => {
            if(!imageSource(read)) return setError(t("The file is not an image that can be shown (png, jpeg, gif, bmp or ico)"));
            setContent(read);
            setName(file.name);
        }).catch((e: unknown) => setError(String(e)));
    };
    const ok = () => {
        if(!content) return onChoose(null);
        if(content === image?.data) return onClose();
        setBusy(true);
        setError(undefined);
        runEnvRequest((authToken) => saveImage(authToken, id, name, content))
            .then((saved) => onChoose({ id: saved, identifier: "", data: content }))
            .catch((e: unknown) => setError(idempiere.restError(e).message)).finally(() => setBusy(false));
    };
    const source = imageSource(content);
    return (
        <FieldDialog className={KEY} title={title} error={error} busy={busy} onOk={ok} onClose={onClose}
                     buttons={<IDialogButton title={t("Reset")} aria-label={t("Reset")} disabled={busy} onClick={() => {
                         setContent(undefined);
                         setName("");
                     }}><IIcon glyph={GLYPH.undo} /></IDialogButton>}>
            <div className={KEY + "-file"}>
                <FileButton label={t("Upload")} accept="image/png,image/jpeg,image/gif,image/bmp,image/x-icon" disabled={busy} onFile={upload} />
                <IInput aria-label={t("File name")} value={name} readOnly />
            </div>
            <div className={KEY + "-preview"}>{source && <img src={source} alt={name} />}</div>
        </FieldDialog>
    );
}

const ImageDialog = (props: ImageDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultImageDialog}
        props={props}
    />
}

ImageDialog.key = KEY;
ImageDialog.Default = DefaultImageDialog;

export default ImageDialog;

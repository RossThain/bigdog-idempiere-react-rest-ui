import './imageEditor.css'
import {useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import {imageSource} from "../../domain/binaryContent";
import ImageDialog from "../imageDialog/ImageDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "imageEditor" as const;

// An image, as ZK's WImageEditor: a small picture, which opens the dialog that changes it. Only one held
// in the system shows, not one that is an address to fetch.
const DefaultImageEditor = ({ field, value, readOnly, onValueChange, style }: FieldEditorProps) => {
    const [ open, setOpen ] = useState(false);
    const image = typeof value === "object" ? value : null;
    const source = imageSource(image?.data);
    return <>
        <button type="button" className={"fieldEditor " + KEY + (source ? " withImage" : "")} style={style} title={field.description} aria-label={field.name}
                disabled={readOnly || !onValueChange} onClick={() => setOpen(true)}>
            {source && <img src={source} alt="" />}
        </button>
        {open && onValueChange && <ImageDialog title={t("Image")} image={image} onClose={() => setOpen(false)}
                                               onChoose={(chosen) => {
                                                   setOpen(false);
                                                   onValueChange(chosen);
                                               }} />}
    </>;
}

const ImageEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultImageEditor}
        props={props}
    />
}

ImageEditor.key = KEY;
ImageEditor.Default = DefaultImageEditor;

export default ImageEditor;

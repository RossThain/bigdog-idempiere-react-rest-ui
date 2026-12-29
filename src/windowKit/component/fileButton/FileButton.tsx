import {useRef} from "react";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IIcon from "../../../components/icon/IIcon";
import type {Glyph} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "fileButton" as const;

export interface FileButtonProps {
    label: string;
    // Shown in place of the label.
    glyph?: Glyph;
    // The kinds of file offered, as an input's `accept`.
    accept?: string;
    disabled?: boolean;
    onFile: (file: File) => void;
}

// A button that asks for a file, as ZK's Upload.
const DefaultFileButton = ({ label, glyph, accept, disabled, onFile }: FileButtonProps) => {
    const input = useRef<HTMLInputElement>(null);
    return <>
        <input ref={input} type="file" accept={accept} hidden
               onChange={(event) => {
                   const file = event.target.files?.[0];
                   // The same file can then be chosen again.
                   event.target.value = "";
                   if(file) onFile(file);
               }} />
        <IDialogButton title={label} aria-label={label} disabled={disabled} onClick={() => input.current?.click()}>
            {glyph ? <IIcon glyph={glyph} /> : label}
        </IDialogButton>
    </>;
}

const FileButton = (props: FileButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFileButton}
        props={props}
    />
}

FileButton.key = KEY;
FileButton.Default = DefaultFileButton;

export default FileButton;

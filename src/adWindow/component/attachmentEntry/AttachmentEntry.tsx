import './attachmentEntry.css'
import type {ComponentProps} from "react";
import IButton from "../../../components/button/IButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import type {AttachmentEntry as Entry} from "../../../rest/attachments";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "attachmentEntry" as const;

export interface AttachmentEntryProps extends ComponentProps<"li"> {
    entry: Entry;
    disabled?: boolean;
    onOpen: () => void;
    onDelete: () => void;
}

// One file of a record's attachment: its name opens it, and a button deletes it.
const DefaultAttachmentEntry = ({ className, entry, disabled, onOpen, onDelete, ...rest }: AttachmentEntryProps) =>
    <li {...rest} className={KEY + (className ? " " + className : "")}>
        <IButton buttonType={IButton.type.Link} className="attachmentEntry-name"
                 onClick={onOpen}>{entry.name}</IButton>
        <IButton buttonType={IButton.type.Muted} title={"Delete " + entry.name} disabled={disabled} onClick={onDelete}>
            <IIcon glyph={GLYPH.trash} />
        </IButton>
    </li>;

const AttachmentEntry = (props: AttachmentEntryProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAttachmentEntry}
        props={props}
    />
}

AttachmentEntry.key = KEY;
AttachmentEntry.Default = DefaultAttachmentEntry;

export default AttachmentEntry;

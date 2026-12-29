import './emailEditor.css'
import type {FieldEditorProps} from "../../registry/fieldEditors";
import IButton from "../../components/button/IButton";
import TextEditor from "../../windowKit/component/textEditor/TextEditor";

// The window's own text editor, wrapped: plus a button that opens the user's mail app.
const EmailEditor = (props: FieldEditorProps) => {
    const address = typeof props.value === "string" ? props.value.trim() : "";
    return <div className="emailEditor">
        <TextEditor {...props} />
        <IButton buttonType={IButton.type.Muted} disabled={!address} title="Write an email"
                 onClick={() => window.open("mailto:" + encodeURI(address), "_self")}>✉</IButton>
    </div>;
}

export default EmailEditor;

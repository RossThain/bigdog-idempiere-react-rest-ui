import './htmlEditor.css'
import {useEffect, useRef} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import IToolbar from "../../../components/toolbar/IToolbar";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "htmlEditor" as const;

export interface HtmlEditorProps {
    title: string;
    // Read when the editor opens: give it another key to show another text.
    html: string;
    readOnly?: boolean;
    onHtmlChange: (html: string) => void;
}

const COMMANDS: { title: string; command: string; glyph: Glyph }[] = [
    { title: "Bold", command: "bold", glyph: GLYPH.bold },
    { title: "Italic", command: "italic", glyph: GLYPH.italic },
    { title: "Underline", command: "underline", glyph: GLYPH.underline },
    { title: "Bulleted List", command: "insertUnorderedList", glyph: GLYPH.bulletList },
    { title: "Numbered List", command: "insertOrderedList", glyph: GLYPH.numberedList },
    { title: "Remove Format", command: "removeFormat", glyph: GLYPH.clearFormat },
];

// Edits a text as HTML, as ZK's CKEditor does, with the browser's own editing in a frame. The frame may not
// run scripts, so nothing the text holds can reach this page; this page reads the text back from it.
const DefaultHtmlEditor = ({ title, html, readOnly, onHtmlChange }: HtmlEditorProps) => {
    const frame = useRef<HTMLIFrameElement>(null);
    const changed = useRef(onHtmlChange);
    useEffect(() => { changed.current = onHtmlChange; });
    const watching = useRef<MutationObserver>(undefined);
    useEffect(() => () => watching.current?.disconnect(), []);
    const onLoad = () => {
        const page = frame.current?.contentDocument;
        if(!page || readOnly) return;
        page.designMode = "on";
        // Watched rather than listened to: Safari gives a frame without scripts no events.
        watching.current?.disconnect();
        watching.current = new MutationObserver(() => changed.current(page.body.innerHTML));
        watching.current.observe(page.body, { childList: true, characterData: true, attributes: true, subtree: true });
    };
    const run = (command: string) => {
        frame.current?.contentWindow?.focus();
        frame.current?.contentDocument?.execCommand(command);
    };
    return (
        <div className={KEY}>
            {!readOnly &&
                <IToolbar className={KEY + "-toolbar"}>
                    {COMMANDS.map((item) =>
                        // The press keeps the text's selection.
                        <IToolbarButton key={item.command} title={t(item.title)} aria-label={t(item.title)} onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => run(item.command)}>
                            <IIcon glyph={item.glyph} />
                        </IToolbarButton>)}
                </IToolbar>}
            <iframe ref={frame} className={KEY + "-text"} title={title} sandbox="allow-same-origin" srcDoc={html} onLoad={onLoad} />
        </div>
    );
}

const HtmlEditor = (props: HtmlEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultHtmlEditor}
        props={props}
    />
}

HtmlEditor.key = KEY;
HtmlEditor.Default = DefaultHtmlEditor;

export default HtmlEditor;

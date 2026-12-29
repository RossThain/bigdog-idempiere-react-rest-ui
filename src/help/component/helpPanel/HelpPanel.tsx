import './helpPanel.css'
import {useEffect, useState, type ComponentProps} from "react";
import idempiere from "idempiere-rest-client";
import IContextMenu, {type IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IFoldPanel from "../../../components/panel/IFoldPanel";
import {CTX} from "../../../env/context";
import runEnvRequest from "../../../env/runEnvRequest";
import {useContextValue} from "../../../env/useEnv";
import type {HelpTopic} from "../../../registry/help";
import {getHelpMessage, saveHelpMessage, type HelpMessage} from "../../../rest/contextHelp";
import HtmlText from "../../../windowKit/component/htmlText/HtmlText";
import TextEditorDialog from "../../../windowKit/component/textEditorDialog/TextEditorDialog";
import useFieldHelp, {clearFieldHelp} from "../../../windowKit/domain/useFieldHelp";
import {helpHtml} from "../../domain/helpHtml";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "helpPanel" as const;

export interface HelpPanelProps extends ComponentProps<"div"> {
    // What the shown tab shows; none for Home.
    topic?: HelpTopic;
}

// ZK's help panel (HelpController): the field the cursor is in, and the help written for what is shown, else its
// own description and help. A right click, or its button, edits a help text of the client's own.
const DefaultHelpPanel = ({ className, topic, ...rest }: HelpPanelProps) => {
    const clientId = Number(useContextValue(CTX.clientId));
    const field = useFieldHelp((state) => state.field);
    const [ read, setRead ] = useState<{ key: string; message?: HelpMessage }>();
    const [ menu, setMenu ] = useState<IContextMenuPoint>();
    const [ editing, setEditing ] = useState(false);
    const [ error, setError ] = useState<string>();
    const kind = topic?.kind;
    const id = topic?.id;
    const key = `${kind}:${id}`;
    useEffect(() => {
        let left = false;
        clearFieldHelp();
        runEnvRequest((authToken) => getHelpMessage(authToken, kind && id !== undefined ? { kind, id } : undefined, clientId))
            // A role that can't read it gets the screen's own words.
            .catch(() => undefined).then((message) => { if(!left) setRead({ key: `${kind}:${id}`, message }); });
        return () => { left = true; };
    }, [kind, id, clientId]);
    const message = read?.key === key ? read.message : undefined;
    const save = (html: string) => {
        if(!message) return;
        runEnvRequest((authToken) => saveHelpMessage(authToken, message.id, html)).then(() => {
            setRead({ key, message: { ...message, html } });
            setEditing(false);
            setError(undefined);
        }).catch((e: unknown) => { setEditing(false); setError(idempiere.restError(e).message); });
    };
    const title = topic ? t("How To") : t("Getting Started");
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            {topic && topic.kind !== "form" &&
                <IFoldPanel title={t("Tool Tip")} foldable>
                    <HtmlText title={t("Tool Tip")} html={field ? helpHtml(field) : `<p><em>(${t("Place your cursor into a field on the screen")})</em></p>`} />
                </IFoldPanel>}
            <IFoldPanel title={title} foldable
                        tools={message?.own && <button type="button" className="iFoldPanel-tool" title={t("Edit")} aria-label={t("Edit")} onClick={() => setEditing(true)}>
                            <IIcon glyph={GLYPH.edit} />
                        </button>}
                        onContextMenu={message?.own ? (event) => { event.preventDefault(); setMenu({ x: event.clientX, y: event.clientY }); } : undefined}>
                {error && <p role="alert" className={KEY + "-error"}>{error}</p>}
                {read?.key === key && <HtmlText title={title} html={message?.html ?? (topic ? helpHtml(topic) : `<p><em>(${t("Not available")})</em></p>`)} />}
            </IFoldPanel>
            {menu && <IContextMenu at={menu} onClose={() => setMenu(undefined)}
                                   items={[{ key: "edit", label: t("Edit"), icon: <IIcon glyph={GLYPH.edit} />, onClick: () => setEditing(true) }]} />}
            {editing && message &&
                <TextEditorDialog title={title} text={message.html} readOnly={false} maxLength={0} html onSave={save} onClose={() => setEditing(false)} />}
        </div>
    );
}

const HelpPanel = (props: HelpPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultHelpPanel}
        props={props}
    />
}

HelpPanel.key = KEY;
HelpPanel.Default = DefaultHelpPanel;

export default HelpPanel;

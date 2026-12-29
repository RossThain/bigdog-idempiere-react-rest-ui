import './textEditorDialog.css'
import {useEffect, useRef, useState, type KeyboardEvent} from "react";
import IButton from "../../../components/button/IButton";
import IConfirmPanel from "../../../components/dialog/IConfirmPanel";
import IDialog from "../../../components/dialog/IDialog";
import IDialogButton from "../../../components/dialog/IDialogButton";
import IDialogFooter from "../../../components/dialog/IDialogFooter";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IDialogMaximizeButton from "../../../components/dialog/IDialogMaximizeButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import IOverlay from "../../../components/overlay/IOverlay";
import ITab from "../../../components/tab/ITab";
import ITabBox from "../../../components/tab/ITabBox";
import ITabList from "../../../components/tab/ITabList";
import ITabPanel from "../../../components/tab/ITabPanel";
import ITextArea from "../../../components/textArea/ITextArea";
import {lengthStatus} from "../../domain/lengthStatus";
import HtmlEditor from "../htmlEditor/HtmlEditor";
import ConfirmDialog from "../confirmDialog/ConfirmDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "textEditorDialog" as const;

export interface TextEditorDialogProps {
    title: string;
    text: string;
    readOnly: boolean;
    // 0 for no limit.
    maxLength: number;
    // Opens on the HTML tab.
    html?: boolean;
    onSave: (text: string) => void;
    onClose: () => void;
}

// A text field's larger editor, as ZK's WTextEditorDialog: the text, and the same edited as HTML.
const DefaultTextEditorDialog = ({ title, text: opened, readOnly, maxLength, html, onSave, onClose }: TextEditorDialogProps) => {
    const [ original ] = useState(opened);
    const [ text, setText ] = useState(original);
    const [ showsHtml, setShowsHtml ] = useState(html ?? false);
    const [ maximized, setMaximized ] = useState(false);
    const [ resetting, setResetting ] = useState(false);
    const [ resets, setResets ] = useState(0);
    const [ error, setError ] = useState<string>();
    const dialog = useRef<HTMLDivElement>(null);
    useEffect(() => { (dialog.current?.querySelector<HTMLElement>("textarea:not(:read-only)") ?? dialog.current)?.focus(); }, []);
    const save = () => {
        if(readOnly) return onClose();
        if(maxLength > 0 && text.length > maxLength)
            return setError(t("Your text is too long and exceed maximum size ({0} / {1}) ; please reduce it before proceeding", text.length, maxLength));
        onSave(text);
    };
    const onKeyDown = (event: KeyboardEvent) => {
        event.stopPropagation();
        if(event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        if(resetting) setResetting(false);
        else onClose();
    };
    return (
        <IOverlay>
            <IDialog fillsPhone maximized={maximized} ref={dialog} tabIndex={-1} role="dialog" aria-label={title} className={KEY} onKeyDown={onKeyDown}>
                <IDialogHeading tools={<>
                    <IDialogMaximizeButton maximized={maximized} onMaximizedChange={setMaximized} />
                    <IDialogHeadingButton title={t("Close")} onClick={onClose}>
                        <IIcon glyph={GLYPH.times} />
                    </IDialogHeadingButton>
                </>}>{title}</IDialogHeading>
                <div className={KEY + "-body"}>
                    <ITabBox>
                        <ITabList>
                            <ITab selected={!showsHtml} onTabSelect={() => setShowsHtml(false)}>{t("Text")}</ITab>
                            <ITab selected={showsHtml} onTabSelect={() => setShowsHtml(true)}>{t("HTML")}</ITab>
                        </ITabList>
                        <ITabPanel hidden={showsHtml}>
                            <ITextArea className={KEY + "-text"} aria-label={title} value={text} readOnly={readOnly} onTextChange={setText} />
                        </ITabPanel>
                        <ITabPanel hidden={!showsHtml}>
                            {showsHtml && <HtmlEditor key={resets} title={t("{0} as HTML", title)} html={text} readOnly={readOnly} onHtmlChange={setText} />}
                        </ITabPanel>
                    </ITabBox>
                    {error && <IErrorMessage>{error}</IErrorMessage>}
                </div>
                <IDialogFooter>
                    <IConfirmPanel onOk={save} onCancel={onClose}>
                        {!readOnly &&
                            <IDialogButton buttonType={IButton.type.Muted} title={t("Reset")} aria-label={t("Reset")} onClick={() => setResetting(true)}>
                                <IIcon glyph={GLYPH.undo} />
                            </IDialogButton>}
                        {maxLength > 0 && <span className={KEY + "-status"}>{lengthStatus(text.length, maxLength)}</span>}
                    </IConfirmPanel>
                </IDialogFooter>
            </IDialog>
            {resetting &&
                <ConfirmDialog heading={title} message={t("You'll lose all your unsaved changes ; proceed?")} icon={ConfirmDialog.questionIcon}
                               confirmLabel={t("Reset")} onCancel={() => setResetting(false)}
                               onConfirm={() => {
                                   setResetting(false);
                                   setError(undefined);
                                   setText(original);
                                   setResets(resets + 1);
                               }} />}
        </IOverlay>
    );
}

const TextEditorDialog = (props: TextEditorDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultTextEditorDialog}
        props={props}
    />
}

TextEditorDialog.key = KEY;
TextEditorDialog.Default = DefaultTextEditorDialog;

export default TextEditorDialog;

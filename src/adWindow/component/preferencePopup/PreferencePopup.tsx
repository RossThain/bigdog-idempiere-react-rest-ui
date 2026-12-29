import './preferencePopup.css'
import {useEffect, useRef, type RefObject} from "react";
import {createPortal} from "react-dom";
import IButton from "../../../components/button/IButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import usePopupPlace from "../../../components/overlay/usePopupPlace";
import {contextString, CTX} from "../../../env/context";
import useEnv from "../../../env/useEnv";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import {toLocale} from "../../../windowKit/domain/fieldValue";
import useQuickEntry from "../../domain/useQuickEntry";
import QuickEntryFields from "../quickEntryFields/QuickEntryFields";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "preferencePopup" as const;

export interface PreferencePopupProps {
    // The user's AD_UserPreference, and the window that shows it.
    recordId: number;
    windowId: number;
    // Under this link.
    over: RefObject<HTMLElement | null>;
    links: { label: string; onClick: () => void }[];
    onClose: () => void;
}

// ZK's Preference (WPreference): the user's most used preferences, links to the rest, and Save.
const DefaultPreferencePopup = ({ recordId, windowId, over, links, onClose }: PreferencePopupProps) => {
    const context = useEnv((env) => env.context);
    const setContext = useEnv((env) => env.setContext);
    const { state, busy, error, save, setValue } = useQuickEntry(windowId, recordId, true, (name) => contextString(context, name));
    const popup = usePopupPlace<HTMLDivElement>(true, over, state);
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });
    // A press in a list or dialog opened from it is its own too: React's events come through those.
    const own = useRef(false);
    useEffect(() => {
        const leave = () => {
            // After React has told it of the press.
            setTimeout(() => {
                if(!own.current) close.current();
                own.current = false;
            });
        };
        document.addEventListener("pointerdown", leave, true);
        return () => document.removeEventListener("pointerdown", leave, true);
    }, []);
    const onSave = () => {
        save().then((id) => {
            if(id === undefined) return;
            const autoCommit = state?.tabs[0].values.AutoCommit;
            if(autoCommit !== undefined) setContext({ [CTX.autoCommit]: autoCommit === false ? "N" : "Y" });
            onClose();
        });
    };
    return createPortal(
        <div ref={popup} className={KEY} role="dialog" aria-label={t("Preference")} onPointerDown={() => { own.current = true; }}
             onKeyDown={(event) => {
                 event.stopPropagation();
                 if(event.key === "Escape" && !event.defaultPrevented) onClose();
             }}>
            {!state && !error && <WindowLoading />}
            {state && <QuickEntryFields state={state} busy={busy} locale={toLocale(contextString(context, CTX.language))} onValueChange={setValue} />}
            {error && <IErrorMessage>{error}</IErrorMessage>}
            {links.map(({ label, onClick }) =>
                <IButton key={label} buttonType={IButton.type.Link} className={KEY + "-link"} onClick={() => { onClose(); onClick(); }}>{label}</IButton>)}
            <IButton buttonType={IButton.type.Muted} className={KEY + "-save"} title={t("Save")} aria-label={t("Save")} disabled={!state || busy} onClick={onSave}>
                <IIcon glyph={GLYPH.save} />
            </IButton>
        </div>, document.body);
}

const PreferencePopup = (props: PreferencePopupProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultPreferencePopup}
        props={props}
    />
}

PreferencePopup.key = KEY;
PreferencePopup.Default = DefaultPreferencePopup;

export default PreferencePopup;

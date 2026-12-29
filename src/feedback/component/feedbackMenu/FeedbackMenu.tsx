import {useState} from "react";
import IButton from "../../../components/button/IButton";
import IContextMenu, {type IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import runEnvRequest from "../../../env/runEnvRequest";
import {getFeedbackAddresses} from "../../../rest/feedback";
import takeScreenshot from "../../domain/screenshot";
import RequestDialog from "../requestDialog/RequestDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "feedbackMenu" as const;

// No props of its own; an interface so it can be extended by declaration merging.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface FeedbackMenuProps {}

// The header's Feedback, as ZK's: a new request with a picture of the screen, or a mail to support, which the
// user's own mail program writes.
const DefaultFeedbackMenu = () => {
    const [ menu, setMenu ] = useState<IContextMenuPoint>();
    const [ request, setRequest ] = useState<{ screenshot?: string }>();
    const mail = () => {
        runEnvRequest(getFeedbackAddresses).then(({ to, cc }) => {
            const query = new URLSearchParams({ ...(cc && { cc }), subject: "Feedback" }).toString().replaceAll("+", "%20");
            window.location.href = `mailto:${to}?${query}`;
        }).catch(() => { window.location.href = "mailto:"; });
    };
    return <>
        <IButton buttonType={IButton.type.Link} aria-haspopup="menu" onClick={(event) => {
            const { left, bottom } = event.currentTarget.getBoundingClientRect();
            setMenu({ x: left, y: bottom });
        }}>{t("Feedback")}</IButton>
        {menu && <IContextMenu at={menu} onClose={() => setMenu(undefined)} items={[
            { key: "request", label: t("Create New Request"), icon: <IIcon glyph={GLYPH.comment} />, onClick: () => {
                // After the menu has gone, so it isn't in the picture.
                requestAnimationFrame(() => { takeScreenshot().then((screenshot) => setRequest({ screenshot })); });
            } },
            { key: "mail", label: t("EMail to Support"), icon: <IIcon glyph={GLYPH.envelope} />, onClick: mail },
        ]} />}
        {request && <RequestDialog screenshot={request.screenshot} onClose={() => setRequest(undefined)} />}
    </>;
}

const FeedbackMenu = (props: FeedbackMenuProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFeedbackMenu}
        props={props}
    />
}

FeedbackMenu.key = KEY;
FeedbackMenu.Default = DefaultFeedbackMenu;

export default FeedbackMenu;

import {useRef, useState} from "react";
import IButton from "../../../components/button/IButton";
import {CTX} from "../../../env/context";
import runEnvRequest from "../../../env/runEnvRequest";
import {useContextValue} from "../../../env/useEnv";
import {useOpenEntry} from "../../../registry/openers";
import {MENU_ACTION} from "../../../rest/types";
import {getUserPreferenceId} from "../../../rest/userPreference";
import {accessibleWindows} from "../../../windowKit/domain/useZoom";
import PreferencePopup from "../preferencePopup/PreferencePopup";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "preferenceLink" as const;

export interface PreferenceLinkProps {
    // Opens Manage Gadgets.
    onManageGadgets?: () => void;
}

// AD_Window_ID of User Preference and My Profile, core windows, and AD_Table_ID of AD_UserPreference.
const PREFERENCE_WINDOW = 200073;
const PROFILE_WINDOW = 53100;
const PREFERENCE_TABLE = 200174;

// The header's Preference, as ZK's; for a role that may not open User Preference, only what it may.
const DefaultPreferenceLink = ({ onManageGadgets }: PreferenceLinkProps) => {
    const userId = Number(useContextValue(CTX.userId));
    const clientId = Number(useContextValue(CTX.clientId));
    const roleId = String(useContextValue(CTX.roleId) ?? "");
    const openEntry = useOpenEntry();
    const link = useRef<HTMLSpanElement>(null);
    const [ shown, setShown ] = useState<{ recordId: number; windows: Set<number> }>();
    const open = () => {
        if(shown) return setShown(undefined);
        Promise.all([runEnvRequest((authToken) => getUserPreferenceId(authToken, userId, clientId)), accessibleWindows(roleId)])
            .then(([ recordId, windows ]) => setShown({ recordId, windows })).catch(() => onManageGadgets?.());
    };
    const openWindow = (windowId: number, name: string, recordId?: number) =>
        openEntry?.({ id: 0, name, action: MENU_ACTION.window, targetId: windowId, isSOTrx: true, children: [] },
            recordId === undefined ? undefined : { id: recordId, tableId: PREFERENCE_TABLE, context: {} });
    return (
        <span ref={link}>
            <IButton buttonType={IButton.type.Link} aria-haspopup="dialog" onClick={open}>{t("Preference")}</IButton>
            {shown &&
                <PreferencePopup recordId={shown.recordId} windowId={PREFERENCE_WINDOW} over={link} onClose={() => setShown(undefined)} links={[
                    ...(shown.windows.has(PREFERENCE_WINDOW) ? [{ label: t("More Preferences"), onClick: () => openWindow(PREFERENCE_WINDOW, "User Preference", shown.recordId) }] : []),
                    ...(shown.windows.has(PROFILE_WINDOW) ? [{ label: t("My Profile"), onClick: () => openWindow(PROFILE_WINDOW, "My Profile") }] : []),
                    ...(onManageGadgets ? [{ label: t("Manage Gadgets"), onClick: onManageGadgets }] : []),
                ]} />}
        </span>
    );
}

const PreferenceLink = (props: PreferenceLinkProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultPreferenceLink}
        props={props}
    />
}

PreferenceLink.key = KEY;
PreferenceLink.Default = DefaultPreferenceLink;

export default PreferenceLink;

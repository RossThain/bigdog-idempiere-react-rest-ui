import './userPanel.css'
import {useState, type ComponentProps, type ReactNode} from "react";
import IButton from "../../../components/button/IButton";
import {logOut} from "../../../rest/auth";
import useEnv from "../../../env/useEnv";
import {contextString, CTX} from "../../../env/context";
import ConfirmDialog from "../../../windowKit/component/confirmDialog/ConfirmDialog";
import UserLabel from "../userLabel/UserLabel";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "userPanel" as const;

export interface UserPanelProps extends ComponentProps<"div"> {
    // More links, before Change Role and Log Out.
    links?: ReactNode;
    // Some tab has edits: leaving asks first.
    unsaved?: boolean;
}

// The header's right side, as ZK's: `user@client.organization/role`, and the links under it.
const DefaultUserPanel = ({ className, links, unsaved, ...rest }: UserPanelProps) => {
    const auth = useEnv((state) => state.auth);
    const context = useEnv((state) => state.context);
    const logOutEnv = useEnv((state) => state.logOut);
    const changeRoleEnv = useEnv((state) => state.changeRole);
    const [ leaving, setLeaving ] = useState<{ label: string; leave: () => void }>();
    const value = (name: string) => contextString(context, name) ?? "";

    const who = `${value(CTX.userName)}@${value(CTX.clientName)}.${value(CTX.organizationName)}/${value(CTX.roleName)}`;
    const warehouse = value(CTX.warehouseName);

    const end = (label: string, clear: () => void) => {
        const leave = () => {
            if(auth) logOut(auth.authToken).catch(() => { /* the session is cleared anyway */ });
            clear();
        };
        if(unsaved) setLeaving({ label, leave });
        else leave();
    };

    return (
        <div {...rest} className={"userPanel" + (className ? " " + className : "")}>
            <UserLabel title={warehouse ? `${who} (${warehouse})` : who}>{who}</UserLabel>
            <div className="userPanel-links">
                {links}
                <IButton buttonType={IButton.type.Link} onClick={() => end("Change Role", changeRoleEnv)}>{t("Change Role")}</IButton>
                <IButton buttonType={IButton.type.Link} onClick={() => end("Log Out", logOutEnv)}>{t("Log Out")}</IButton>
            </div>
            {leaving &&
                <ConfirmDialog heading={leaving.label} icon={ConfirmDialog.questionIcon} confirmLabel={leaving.label}
                               message={t("There are unsaved changes - are you sure to close?")}
                               onConfirm={leaving.leave} onCancel={() => setLeaving(undefined)} />}
        </div>
    )
}

const UserPanel = (props: UserPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultUserPanel}
        props={props}
    />
}

UserPanel.key = KEY;
UserPanel.Default = DefaultUserPanel;

export default UserPanel;

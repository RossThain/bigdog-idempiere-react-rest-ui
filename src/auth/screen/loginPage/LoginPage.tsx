import './loginPage.css'
import {type ComponentProps, type FormEvent, useState} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import IPanel from "../../../components/panel/IPanel";
import IPanelHeading from "../../../components/panel/IPanelHeading";
import IPanelButtons from "../../../components/panel/IPanelButtons";
import IFormGrid from "../../../components/form/IFormGrid";
import IFormField from "../../../components/form/IFormField";
import IInput from "../../../components/input/IInput";
import IButton from "../../../components/button/IButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import ISelector from "../../../components/selector/ISelector";
import type {LoginLanguage} from "../../../rest/messages";
import {useBrand} from "../../../theme/brand";
import LoginChoice from "../../component/loginChoice/LoginChoice";
import LoginLogo from "../../component/loginLogo/LoginLogo";
import useLogin from "../../domain/useLogin";
import {LEVELS} from "../../domain/loginTree";
import {t} from "../../../registry/translate";

const KEY = "loginPage" as const;

export interface LoginPageProps extends ComponentProps<"form"> {}

const DefaultLoginPage = ({ className, onSubmit, ...rest }: LoginPageProps) => {
    const { languages, language, selectLanguage, lastUserName, starting, choosing, steps, complete, loading: working, error, submitCredentials, select, confirm, reset } = useLogin();
    const loading = working || starting;
    const [ userName, setUserName ] = useState(lastUserName);
    const [ password, setPassword ] = useState("");
    const brand = useBrand();

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        onSubmit?.(e);
        if(loading) return;
        if(!choosing) {
            if(userName.trim() && password) submitCredentials(userName.trim(), password);
        }
        else if(complete) confirm();
    }

    // As ZK does: the help page in a new tab.
    const onHelp = () => {
        if(brand.loginHelpUrl) window.open(brand.loginHelpUrl.replace("{lang}", (language ?? "en").slice(0, 2)), "_blank", "noopener");
    }

    const onCancel = () => {
        setPassword("");
        reset();
    }

    return (
        <form {...rest} className={KEY + (className ? " " + className : "")} onSubmit={handleSubmit}>
            <IPanel className="loginPage-panel">
                {/* The role screen's heading is ZK's `SelectRole` message. */}
                {choosing
                    ? <IPanelHeading>{t("Select Role")}</IPanelHeading>
                    : brand.loginHeader && <IPanelHeading>{brand.loginHeader}</IPanelHeading>}
                <LoginLogo />
                <IFormGrid className="loginPage-fields">
                    {!choosing ? <>
                        <IFormField label={t("User")}>
                            <IInput autoComplete="username" autoFocus value={userName}
                                disabled={loading} onInputChange={setUserName} />
                        </IFormField>
                        <IFormField label={t("Password")}>
                            <IInput type="password" autoComplete="current-password"
                                value={password} disabled={loading} onInputChange={setPassword} />
                        </IFormField>
                        {languages.length > 1 && <IFormField label={t("Language")}>
                            <ISelector options={languages} selectedIndex={languages.findIndex(({ code }) => code === language)} disabled={loading}
                                       optionToString={(option) => (option as LoginLanguage).name}
                                       onSelect={(option) => option && selectLanguage((option as LoginLanguage).code)} />
                        </IFormField>}
                    </> : <>
                        {LEVELS.map((level) =>
                            <LoginChoice key={level} level={level} disabled={loading}
                                step={steps.find((step) => step.level === level)}
                                onSelect={(id) => select(level, id)} />)}
                    </>}
                </IFormGrid>
                <IErrorMessage className="loginPage-error">{error ? error.message || error.title : ""}</IErrorMessage>
                <IPanelButtons className="loginPage-buttons">
                    <IButton type="submit">
                        ✓ {t("OK")}
                    </IButton>
                    {choosing && <IButton buttonType={IButton.type.Muted} disabled={loading}
                        onClick={onCancel}>{t("Cancel")}</IButton>}
                    {brand.loginHelpUrl && <IButton buttonType={IButton.type.Muted} onClick={onHelp}>? {t("Help")}</IButton>}
                </IPanelButtons>
            </IPanel>
        </form>
    )
}

// Registered by key, like every component, so it can be replaced.
const LoginPage = (props: LoginPageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLoginPage}
        props={props}
    />
}

LoginPage.key = KEY;
LoginPage.Default = DefaultLoginPage;

export default LoginPage;

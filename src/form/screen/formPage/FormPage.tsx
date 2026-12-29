import './formPage.css'
import {createElement, Suspense} from "react";
import {useTabHelp} from "../../../registry/help";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import type {OpenerProps} from "../../../registry/openers";
import {useFormComponent} from "../../../registry/forms";
import IButton from "../../../components/button/IButton";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import IPanelButtons from "../../../components/panel/IPanelButtons";
import IPanelHeading from "../../../components/panel/IPanelHeading";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import useFormDefinition from "../../domain/useFormDefinition";
import {t} from "../../../registry/translate";

const KEY = "formPage" as const;

export interface FormPageProps extends OpenerProps {}

// What a form menu entry opens: the React form a plugin registered for the AD_Form's class name.
// iDempiere's own forms are ZK screens, so none shows here until one is written.
const DefaultFormPage = ({ entry, record, onClose }: FormPageProps) => {
    const { form, error } = useFormDefinition(entry.targetId);
    useTabHelp("form", form);
    const registered = useFormComponent(form?.className);

    const close = onClose && <IButton buttonType={IButton.type.Muted} onClick={onClose}>{t("Close")}</IButton>;
    if(error || (form && !registered)) return <div className="formPage formPage-message">
        <IPanelHeading>{form?.name ?? entry.name}</IPanelHeading>
        <IErrorMessage>{error ?? t("This form ({0}) has no screen in this app yet.", form?.className ?? "no class name")}</IErrorMessage>
        {close && <IPanelButtons>{close}</IPanelButtons>}
    </div>;
    if(!form || !registered) return <div className="formPage"><WindowLoading /></div>;

    // A plugin's form may be lazy: it loads the first time it opens.
    return <div className="formPage">
        <Suspense fallback={<WindowLoading />}>
            {createElement(registered, { form, entry, record, onClose })}
        </Suspense>
    </div>;
}

const FormPage = (props: FormPageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFormPage}
        props={props}
    />
}

FormPage.key = KEY;
FormPage.Default = DefaultFormPage;

export default FormPage;

import IFormField from "../../../components/form/IFormField";
import ISelector from "../../../components/selector/ISelector";
import type {NamedId} from "../../../rest/types";
import type {LoginLevel, LoginStep} from "../../domain/loginTree";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "loginChoice" as const;

const LABELS: Record<LoginLevel, string> = {
    client: "Client",
    role: "Role",
    organization: "Organization",
    warehouse: "Warehouse",
};

export interface LoginChoiceProps {
    level: LoginLevel;
    // Undefined until the level above is chosen and this one is loaded.
    step?: LoginStep;
    disabled?: boolean;
    onSelect: (id: number) => void;
}

// One level of the login tree, always shown, as ZK does: a dropdown when there is a real choice,
// and a disabled one when there is a single option or the level isn't loaded yet.
const DefaultLoginChoice = ({ level, step, disabled, onSelect }: LoginChoiceProps) => {
    const options = step?.options ?? [];
    const index = options.findIndex((option) => option.id === step?.selectedId);
    return (
        <IFormField label={t(LABELS[level])}>
            <ISelector
                options={options}
                selectedIndex={index}
                disabled={disabled || options.length <= 1}
                optionToString={(option) => (option as NamedId).name}
                onSelect={(option) => option && onSelect((option as NamedId).id)}
            />
        </IFormField>
    )
}

const LoginChoice = (props: LoginChoiceProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLoginChoice}
        props={props}
    />
}

LoginChoice.key = KEY;
LoginChoice.Default = DefaultLoginChoice;

export default LoginChoice;

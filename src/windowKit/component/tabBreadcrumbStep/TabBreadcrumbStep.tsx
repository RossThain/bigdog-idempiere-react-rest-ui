import './tabBreadcrumbStep.css'
import type {ComponentProps} from "react";
import IButton from "../../../components/button/IButton";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "tabBreadcrumbStep" as const;

export interface TabBreadcrumbStepProps extends ComponentProps<"span"> {
    name: string;
    // The tab shown now: plain text, not a link.
    current?: boolean;
    // Not the first step: a separator goes before it.
    separated?: boolean;
    onTabOpen?: () => void;
}

// One tab in the breadcrumb: a link back up to it, or the tab shown now.
const DefaultTabBreadcrumbStep = ({ className, name, current, separated, onTabOpen, ...rest }: TabBreadcrumbStepProps) =>
    <span {...rest} className={"tabBreadcrumbStep" + (current ? " current" : "") + (className ? " " + className : "")}>
        {separated && <span className="tabBreadcrumbStep-separator">&gt;</span>}
        {current
            ? <span className="tabBreadcrumbStep-name">{name}</span>
            : <IButton buttonType={IButton.type.Link} onClick={onTabOpen}>{name}</IButton>}
    </span>;

const TabBreadcrumbStep = (props: TabBreadcrumbStepProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultTabBreadcrumbStep}
        props={props}
    />
}

TabBreadcrumbStep.key = KEY;
TabBreadcrumbStep.Default = DefaultTabBreadcrumbStep;

export default TabBreadcrumbStep;

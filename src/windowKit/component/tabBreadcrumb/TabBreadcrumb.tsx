import './tabBreadcrumb.css'
import type {ComponentProps} from "react";
import TabBreadcrumbStep from "../tabBreadcrumbStep/TabBreadcrumbStep";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import RecordNavigator from "../recordNavigator/RecordNavigator";

const KEY = "tabBreadcrumb" as const;

export interface BreadcrumbTab {
    index: number;
    name: string;
}

export interface TabBreadcrumbProps extends ComponentProps<"nav"> {
    // From the first tab down to the one shown.
    path: BreadcrumbTab[];
    // "3 / 3403", the shown record's place.
    status?: string;
    // Opens the shown record's info; none where there is no saved record.
    onStatusClick?: () => void;
    onTabOpen: (index: number) => void;
    // First, previous, next and last record, either side of the status; none shows no buttons.
    onStep?: (by: 1 | -1) => void;
    onEnd?: (end: "first" | "last") => void;
    canStepBack?: boolean;
    canStepForward?: boolean;
}

// Where the shown tab is, as ZK's breadcrumb: the tabs above it are links back up; the record's
// place on the right, between the first and previous, and the next and last record buttons.
const DefaultTabBreadcrumb = ({ className, path, status, onStatusClick, onTabOpen, onStep, onEnd, canStepBack = false,
                                canStepForward = false, ...rest }: TabBreadcrumbProps) =>
    <nav {...rest} className={"tabBreadcrumb" + (className ? " " + className : "")}>
        <span className="tabBreadcrumb-path">
            {path.map((tab, place) =>
                <TabBreadcrumbStep key={tab.index} name={tab.name} separated={place > 0}
                    current={place === path.length - 1} onTabOpen={() => onTabOpen(tab.index)} />)}
        </span>
        {(status || onStep || onEnd) &&
            <RecordNavigator status={status} onStatusClick={onStatusClick} onStep={onStep} onEnd={onEnd}
                             canStepBack={canStepBack} canStepForward={canStepForward} showKeys />}
    </nav>;

const TabBreadcrumb = (props: TabBreadcrumbProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultTabBreadcrumb}
        props={props}
    />
}

TabBreadcrumb.key = KEY;
TabBreadcrumb.Default = DefaultTabBreadcrumb;

export default TabBreadcrumb;

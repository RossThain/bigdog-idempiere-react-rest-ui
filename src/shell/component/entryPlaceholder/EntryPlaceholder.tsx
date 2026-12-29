import './entryPlaceholder.css'
import type {ComponentProps} from "react";
import {MENU_ACTION, type MenuNode} from "../../../rest/types";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "entryPlaceholder" as const;

export interface EntryPlaceholderProps extends ComponentProps<"div"> {
    entry: MenuNode;
}

const ACTION_NAMES: Record<string, string> = {
    [MENU_ACTION.window]: "Window",
    [MENU_ACTION.form]: "Form",
    [MENU_ACTION.process]: "Process",
    [MENU_ACTION.report]: "Report",
    [MENU_ACTION.workflow]: "Workflow",
    [MENU_ACTION.task]: "Task",
    [MENU_ACTION.workbench]: "Workbench",
    [MENU_ACTION.info]: "Info window",
    [MENU_ACTION.detail]: "Detail",
};

// Shown in a tab until something is registered to open its kind of entry: what it would open.
const DefaultEntryPlaceholder = ({ className, entry, ...rest }: EntryPlaceholderProps) => {
    const kind = (entry.action && ACTION_NAMES[entry.action]) ?? `Action ${entry.action}`;
    return (
        <div {...rest} className={"entryPlaceholder" + (className ? " " + className : "")}>
            <h2 className="entryPlaceholder-name">{entry.name}</h2>
            {entry.description && <p>{entry.description}</p>}
            <p>{t("Would open {0} {1}. Not built yet.", t(kind), entry.targetId ?? "")}</p>
        </div>
    )
}

const EntryPlaceholder = (props: EntryPlaceholderProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultEntryPlaceholder}
        props={props}
    />
}

EntryPlaceholder.key = KEY;
EntryPlaceholder.Default = DefaultEntryPlaceholder;

export default EntryPlaceholder;

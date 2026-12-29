import './quickEntryFields.css'
import useEnv from "../../../env/useEnv";
import type {RecordValue} from "../../../rest/types";
import DialogField from "../../../windowKit/component/dialogField/DialogField";
import FieldEditor from "../../../windowKit/component/fieldEditor/FieldEditor";
import {isEmptyValue} from "../../../windowKit/domain/fieldValue";
import {quickEntryTabs, quickFieldState} from "../../domain/quickEntry";
import {windowResolver} from "../../domain/windowContext";
import type {WindowState} from "../../domain/windowState";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "quickEntryFields" as const;

export interface QuickEntryFieldsProps {
    state: WindowState;
    busy: boolean;
    locale?: string;
    onValueChange: (tabIndex: number, columnName: string, value: RecordValue) => void;
}

// The quick entry fields of a window's record, those of its detail tabs under the tab's name.
const DefaultQuickEntryFields = ({ state, busy, locale, onValueChange }: QuickEntryFieldsProps) => {
    const loginContext = useEnv((env) => env.context);
    const { definition } = state;
    return <>{quickEntryTabs(definition).map(({ index, tab, fields }) =>
        <div key={tab.id} className={KEY + "-tab"}>
            {index > 0 && <div className={KEY + "-heading"}>{tab.name}</div>}
            {fields.map((field) => {
                const { displayed, editable, mandatory } = quickFieldState(state, index, field, loginContext);
                const value = state.tabs[index].values[field.columnName] ?? null;
                return displayed && <DialogField key={field.id} field={field} mandatory={mandatory}
                                                 missing={editable && mandatory && isEmptyValue(field, value)}>
                    <FieldEditor windowId={definition.id} field={field} value={value} readOnly={busy || !editable} mandatory={mandatory} locale={locale}
                                 resolve={windowResolver(state, index, loginContext)}
                                 onValueChange={(next) => onValueChange(index, field.columnName, next)}
                                 onFieldChange={(column, next) => onValueChange(index, column, next)} />
                </DialogField>;
            })}
        </div>)}</>;
}

const QuickEntryFields = (props: QuickEntryFieldsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultQuickEntryFields}
        props={props}
    />
}

QuickEntryFields.key = KEY;
QuickEntryFields.Default = DefaultQuickEntryFields;

export default QuickEntryFields;

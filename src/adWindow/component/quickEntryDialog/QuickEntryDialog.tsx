import FieldDialog from "../../../windowKit/component/fieldDialog/FieldDialog";
import type {VariableResolver} from "../../../windowKit/domain/logicEvaluator";
import QuickEntryFields from "../quickEntryFields/QuickEntryFields";
import useQuickEntry from "../../domain/useQuickEntry";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "quickEntryDialog" as const;

export interface QuickEntryDialogProps {
    windowId: number;
    // None for a new record.
    recordId?: number;
    isSOTrx: boolean;
    // The values of the record it is opened from.
    resolve: VariableResolver;
    locale?: string;
    onSaved: (recordId: number) => void;
    onClose: () => void;
}

// ZK's quick entry (WQuickEntry): adds or changes a record a field points to, with the few fields its
// window marks for it, those of its detail tabs under the tab's name.
const DefaultQuickEntryDialog = ({ windowId, recordId, isSOTrx, resolve, locale, onSaved, onClose }: QuickEntryDialogProps) => {
    const { state, busy, error, save, setValue } = useQuickEntry(windowId, recordId, isSOTrx, resolve);
    // A new record saved before a detail record was refused is there: the field takes it all the same.
    const added = recordId === undefined ? state?.tabs[0].saved?.id : undefined;
    return (
        <FieldDialog title={state?.definition.name ?? t("Loading…")} error={error} busy={busy || (!state && !error)} okDisabled={!state}
                     onOk={() => { save().then((id) => { if(id !== undefined) onSaved(id); }); }}
                     onClose={() => added === undefined ? onClose() : onSaved(added)}>
            {!state && !error && <div role="status">{t("Loading…")}</div>}
            {state && <QuickEntryFields state={state} busy={busy} locale={locale} onValueChange={setValue} />}
        </FieldDialog>
    );
}

const QuickEntryDialog = (props: QuickEntryDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultQuickEntryDialog}
        props={props}
    />
}

QuickEntryDialog.key = KEY;
QuickEntryDialog.Default = DefaultQuickEntryDialog;

export default QuickEntryDialog;

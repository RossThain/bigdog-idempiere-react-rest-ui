import './accountDialog.css'
import {useState} from "react";
import IGroupBox from "../../../components/groupBox/IGroupBox";
import {GLYPH} from "../../../components/icon/glyphs";
import IIcon from "../../../components/icon/IIcon";
import IPaging from "../../../components/paging/IPaging";
import IToolbar from "../../../components/toolbar/IToolbar";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import type {AccountSchema} from "../../../rest/accounts";
import type {FieldDefinition, Lookup} from "../../../rest/types";
import {isEmptyValue} from "../../domain/fieldValue";
import useAccountDialog from "../../domain/useAccountDialog";
import ConfirmDialog from "../confirmDialog/ConfirmDialog";
import DialogField from "../dialogField/DialogField";
import FieldDialog from "../fieldDialog/FieldDialog";
import FieldEditor from "../fieldEditor/FieldEditor";
import RecordGrid from "../recordGrid/RecordGrid";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "accountDialog" as const;

export interface AccountDialogProps {
    title: string;
    schema: AccountSchema;
    // The field's combination, 0 for none.
    combinationId: number;
    locale?: string;
    // The record the field is on.
    resolve?: (name: string) => string | undefined;
    onChoose: (account: Lookup) => void;
    onClose: () => void;
}

// ZK's account dialog (WAccountDialog): a combination's parts to find or create one by, and the
// combinations found. The row chosen fills in the parts; OK with other parts asks to create theirs.
const DefaultAccountDialog = ({ title, schema, combinationId, locale, resolve, onChoose, onClose }: AccountDialogProps) => {
    const model = useAccountDialog(schema, combinationId, resolve);
    const [ asking, setAsking ] = useState(false);
    const { tab, records, busy } = model;
    const take = () => { model.save().then((account) => { if(account) onChoose(account); }); };
    const ok = () => {
        if(model.current) onChoose(model.current);
        else if(model.checkMandatory()) setAsking(true);
    };
    const line = (field: FieldDefinition) =>
        <DialogField key={field.columnName} field={field} mandatory={field.mandatory} missing={field.mandatory && isEmptyValue(field, model.values[field.columnName])}>
            <FieldEditor windowId={0} field={field} value={model.values[field.columnName] ?? null} readOnly={busy} mandatory={field.mandatory}
                         locale={locale} resolve={model.resolve} onValueChange={(value) => model.setValue(field.columnName, value)} />
        </DialogField>;
    const { page } = records;
    return <>
        <FieldDialog className={KEY} title={title} error={model.error} busy={busy} okDisabled={!tab} onOk={ok} onClose={onClose}>
            <div className={KEY + "-top"}>
                <IGroupBox title={t("Parameter")} className={KEY + "-parameters"}>
                    <div className={KEY + "-fields"}>{model.fields.map(line)}</div>
                    <div className={KEY + "-description"}>{model.description}</div>
                </IGroupBox>
                <IToolbar className={KEY + "-tools"}>
                    <IToolbarButton title={t("Refresh")} aria-label={t("Refresh")} disabled={busy} onClick={model.find}>
                        <IIcon glyph={GLYPH.refresh} />
                    </IToolbarButton>
                    <IToolbarButton title={t("Undo changes")} aria-label={t("Undo changes")} disabled={busy} onClick={model.ignore}>
                        <IIcon glyph={GLYPH.undo} />
                    </IToolbarButton>
                    <IToolbarButton title={t("Save changes")} aria-label={t("Save changes")} disabled={busy}
                                    onClick={() => { if(model.checkMandatory()) model.save(); }}>
                        <IIcon glyph={GLYPH.save} />
                    </IToolbarButton>
                </IToolbar>
            </div>
            {tab && <RecordGrid className={KEY + "-grid"} tab={tab} records={records} locale={locale} onRowSelect={model.selectRow}
                                onRowOpen={(row) => {
                                    const account = model.rowAccount(row);
                                    if(account) onChoose(account);
                                }}
                                onSortBy={model.sortBy} />}
            {page && page.pageCount > 1 &&
                <IPaging pageNo={page.pageNo} pageCount={page.pageCount} pageSize={page.pageSize} rowCount={page.records.length}
                         total={page.rowCount} onPageChange={model.goToPage} />}
            <div role="status" className={KEY + "-status"}>
                <span>{schema.name}</span>
                <span>{page?.rowCount ?? 0}</span>
            </div>
        </FieldDialog>
        {asking && <ConfirmDialog heading={title} message={t("Do you want to create a new account combination ?")} icon={ConfirmDialog.questionIcon}
                                  confirmLabel={t("OK")} onCancel={() => setAsking(false)}
                                  onConfirm={() => {
                                      setAsking(false);
                                      take();
                                  }} />}
    </>;
}

const AccountDialog = (props: AccountDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAccountDialog}
        props={props}
    />
}

AccountDialog.key = KEY;
AccountDialog.Default = DefaultAccountDialog;

export default AccountDialog;

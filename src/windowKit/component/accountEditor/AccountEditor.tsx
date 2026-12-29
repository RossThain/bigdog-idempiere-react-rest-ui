import {useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import {GLYPH} from "../../../components/icon/glyphs";
import runEnvRequest from "../../../env/runEnvRequest";
import {getCombinations} from "../../../rest/accounts";
import {typedFilter} from "../../domain/accounts";
import useAccountSchema from "../../domain/useAccountSchema";
import AccountDialog from "../accountDialog/AccountDialog";
import LookupBox from "../lookupBox/LookupBox";
import LookupEditor from "../lookupEditor/LookupEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "accountEditor" as const;

// An account combination, as ZK's WAccountEditor: type the start of its alias or combination, or open its
// dialog to find or create one, in the record's accounting schema or else the client's.
const DefaultAccountEditor = (props: FieldEditorProps) => {
    const { field, value, readOnly, locale, onValueChange, resolve } = props;
    const editable = !readOnly && onValueChange !== undefined;
    const schema = useAccountSchema(Number(resolve?.("C_AcctSchema_ID") || 0), editable);
    const [ open, setOpen ] = useState(false);
    if(!editable || !schema) return <LookupEditor {...props} />;

    const find = async (text: string) => {
        if(text === "") return onValueChange(null);
        const found = await runEnvRequest((authToken) => getCombinations(authToken, typedFilter(schema.id, text), 2)).catch(() => []);
        if(found.length === 1) onValueChange({ id: found[0].id, identifier: found[0].combination });
        else setOpen(true);
    };
    const current = typeof value === "object" ? value : null;
    return <>
        <LookupBox text={current?.identifier ?? ""} label={field.name} glyph={GLYPH.account} placeholder={field.placeholder}
                   style={props.style} open={open} onOpen={() => setOpen(true)} onFind={find} />
        {open && <AccountDialog title={field.name} schema={schema} combinationId={Number(current?.id ?? 0)} locale={locale} resolve={resolve}
                                onChoose={(account) => {
                                    setOpen(false);
                                    onValueChange(account);
                                }}
                                onClose={() => setOpen(false)} />}
    </>;
}

const AccountEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAccountEditor}
        props={props}
    />
}

AccountEditor.key = KEY;
AccountEditor.Default = DefaultAccountEditor;

export default AccountEditor;

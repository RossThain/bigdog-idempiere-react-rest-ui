import type {FieldEditorProps} from "../../../registry/fieldEditors";
import ListEditor from "../listEditor/ListEditor";
import {paymentRulesLeftOut, PAYMENT_RULES} from "../../domain/paymentRules";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "paymentEditor" as const;

// How a document is paid, as ZK's WPaymentEditor: a payment rule. ZK's button beside it, which takes the
// payment, isn't here: see docs/backend-limitations.md.
const DefaultPaymentEditor = (props: FieldEditorProps) =>
    <ListEditor {...props} field={{ ...props.field, referenceValueId: PAYMENT_RULES }}
                leaveOut={paymentRulesLeftOut(props.resolve?.("IsSOTrx") === "Y")} />;

const PaymentEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultPaymentEditor}
        props={props}
    />
}

PaymentEditor.key = KEY;
PaymentEditor.Default = DefaultPaymentEditor;

export default PaymentEditor;

import {useState} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import {GLYPH} from "../../../components/icon/glyphs";
import AttributeSetDialog from "../attributeSetDialog/AttributeSetDialog";
import LookupBox from "../lookupBox/LookupBox";
import LookupEditor from "../lookupEditor/LookupEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "attributeEditor" as const;

// The columns ZK's WPAttributeEditor and WPAttributeDialog treat apart, by AD_Column_ID.
const PRODUCT_COLUMN = 8418;
const MOVEMENT_COLUMN = 8551;

// An attribute set instance, as ZK's WPAttributeEditor: its description, and a button that opens the
// product's attributes. With no product on the record there are none, and the button clears it.
const DefaultAttributeEditor = (props: FieldEditorProps) => {
    const { field, value, readOnly, locale, onValueChange, onFieldChange, resolve } = props;
    const [ open, setOpen ] = useState(false);
    if(readOnly || !onValueChange || !resolve) return <LookupEditor {...props} />;

    const instanceId = typeof value === "object" && value !== null ? Number(value.id) : 0;
    const productWindow = field.columnId === PRODUCT_COLUMN;
    const productId = Number(resolve("M_ProductBOM_ID") || resolve("M_Product_ID") || 0);
    const onClick = () => {
        if(productWindow || productId > 0) setOpen(true);
        else if(value !== null) onValueChange(null);
    };
    return (
        <>
            {/* Instance 0 is none. */}
            <LookupBox text={instanceId > 0 && typeof value === "object" && value !== null ? value.identifier : ""} label={field.name} glyph={GLYPH.tag}
                       placeholder={field.placeholder} style={props.style} open={open} onOpen={onClick} />
            {open &&
                <AttributeSetDialog instanceId={instanceId} productId={productId} productWindow={productWindow}
                                    movement={field.columnId === MOVEMENT_COLUMN} locale={locale} resolve={resolve}
                                    onChoose={(instance, locator) => {
                                        setOpen(false);
                                        if(locator && !productWindow) {
                                            onFieldChange?.(field.columnName === "M_AttributeSetInstanceTo_ID" ? "M_LocatorTo_ID" : "M_Locator_ID", locator);
                                        }
                                        onValueChange(instance);
                                    }}
                                    onClose={() => setOpen(false)} />}
        </>
    );
}

const AttributeEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultAttributeEditor}
        props={props}
    />
}

AttributeEditor.key = KEY;
AttributeEditor.Default = DefaultAttributeEditor;

export default AttributeEditor;

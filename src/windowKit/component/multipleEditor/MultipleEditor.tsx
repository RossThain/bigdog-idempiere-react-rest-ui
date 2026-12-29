import './multipleEditor.css'
import {useMemo} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import {DISPLAY_TYPE, type RecordValue} from "../../../rest/types";
import {chosenOf, singleField, withChoices} from "../../domain/multipleValue";
import useListValues from "../../domain/useListValues";
import FieldEditor from "../fieldEditor/FieldEditor";
import LookupEditor from "../lookupEditor/LookupEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "multipleEditor" as const;

// A field that takes several choices, as ZK's chosen boxes: each one chosen with a cross to take it off,
// then the list, dropdown or search that adds another.
const DefaultMultipleEditor = (props: FieldEditorProps) => {
    const { field, value, readOnly, onValueChange, style } = props;
    // Kept: a lookup reads its choices again for another field.
    const single = useMemo(() => singleField(field), [field]);
    const names = useListValues(single.displayType === DISPLAY_TYPE.list ? field.referenceValueId : undefined);
    const chosen = chosenOf(value, (id) => names.find((item) => item.value === id)?.name);
    if(readOnly || !onValueChange) return <LookupEditor {...props} value={withChoices([], chosen)} />;

    const add = (values: RecordValue[]) => {
        if(values.some((choice) => choice !== null)) onValueChange(withChoices(chosen, values));
    };
    return (
        <div className={KEY} style={style}>
            {chosen.map((choice) => <span key={choice.id} className={KEY + "-choice"}>
                {choice.identifier}
                <button type="button" title={t("Remove")} aria-label={t("Remove {0}", choice.identifier)}
                        onClick={() => onValueChange(withChoices(chosen.filter(({ id }) => id !== choice.id), []))}>
                    <IIcon glyph={GLYPH.times} />
                </button>
            </span>)}
            <div className={KEY + "-add"}>
                <FieldEditor {...props} windowId={0} field={single} value={null} mandatory={false} style={undefined}
                             onValueChange={(choice) => add([choice])} onValuesChange={add} />
            </div>
        </div>
    );
}

const MultipleEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMultipleEditor}
        props={props}
    />
}

MultipleEditor.key = KEY;
MultipleEditor.Default = DefaultMultipleEditor;

export default MultipleEditor;

import './parameterRow.css'
import {useState, type ComponentProps} from "react";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import ListEditor from "../../../windowKit/component/listEditor/ListEditor";
import RecordFieldMenu from "../../../windowKit/component/recordFieldMenu/RecordFieldMenu";
import StatusMessage from "../../../windowKit/component/statusMessage/StatusMessage";
import {DISPLAY_TYPE, type ProcessParameter, type RecordValue} from "../../../rest/types";
import type {FieldState} from "../../../windowKit/domain/fieldLogic";
import type {RecordValues} from "../../../windowKit/domain/fieldValue";
import FormLabel from "../../../windowKit/component/formLabel/FormLabel";
import FormCell from "../../../windowKit/component/formCell/FormCell";
import FieldEditor from "../../../windowKit/component/fieldEditor/FieldEditor";
import {fieldMenuEntries} from "../../../windowKit/domain/fieldMenu";
import {toName} from "../../domain/parameterValues";
import {useLookupZoom} from "../../../windowKit/domain/useZoom";
import {showsHelp} from "../../../windowKit/domain/useFieldHelp";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "parameterRow" as const;

export interface ParameterRowProps extends ComponentProps<"div"> {
    // Without a process it isn't one of its parameters, but laid out as one: it has no right-click menu.
    processId?: number;
    windowId?: number;
    parameter: ProcessParameter;
    // Its lookup's records can be opened: the label is a link.
    zooms?: boolean;
    // Values of a list not to offer.
    leaveOut?: string[];
    values: RecordValues;
    state?: FieldState;
    readOnly: boolean;
    locale?: string;
    resolve?: (name: string) => string | undefined;
    // Names (the parameter's, or `toName` of it) to mark as needing a value.
    missing?: string[];
    onValueChange?: (name: string, value: RecordValue) => void;
}

const noValue = () => undefined;

// One parameter of a process: its label, its editor and, for a range, a second editor for the
// upper value, as ZK's `ProcessParameterPanel` lays them out. A tick box has its name beside it.
const DefaultParameterRow = ({ className, processId, windowId, parameter, zooms, leaveOut, values, state, readOnly, locale, resolve, missing, onValueChange,
                                 ...rest }: ParameterRowProps) => {
    const editable = !readOnly && (state?.editable ?? true);
    const mandatory = state?.mandatory ?? false;
    // The right-click menu, and the value it is for.
    const [ menu, setMenu ] = useState<{ name: string; at: IContextMenuPoint }>();
    const hasMenu = processId !== undefined && fieldMenuEntries(parameter).some((entry) => entry !== "changeLog");
    const [ message, setMessage ] = useState<{ text: string; error: boolean }>();
    const onMenu = (name: string) => hasMenu ? (at: IContextMenuPoint) => setMenu({ name, at }) : undefined;
    const zoomTo = useLookupZoom();
    const zoom = () => {
        zoomTo(parameter, values[parameter.columnName] ?? null, resolve?.("IsSOTrx") !== "N")
            .catch((error: unknown) => setMessage({ text: String(error), error: true }));
    };
    const editorProps = (name: string) => ({
        windowId: 0, field: parameter, value: values[name] ?? null, readOnly: !editable, mandatory, locale, resolve,
        onValueChange: onValueChange && ((value: RecordValue) => onValueChange(name, value)),
    });
    const editor = (name: string) => {
        const isMissing = missing?.includes(name);
        // The upper value's editor is the same parameter's, so it reads the same lookup.
        return <FormCell missing={isMissing} onMenu={onMenu(name)} title={isMissing ? t("{0} must be filled", parameter.name) : undefined}>
            {leaveOut
                ? <ListEditor {...editorProps(name)} leaveOut={leaveOut} />
                : <FieldEditor {...editorProps(name)} />}
        </FormCell>;
    };
    return (
        <div onFocus={showsHelp(parameter)} {...rest} className={"parameterRow" + (parameter.range ? " range" : "") + (className ? " " + className : "")}>
            {parameter.displayType === DISPLAY_TYPE.yesNo ? <span /> : <FormLabel field={parameter} mandatory={mandatory} onZoom={zooms ? zoom : undefined}
                                                                                       onMenu={onMenu(parameter.columnName)} />}
            {editor(parameter.columnName)}
            {parameter.range && <span className="parameterRow-to">-</span>}
            {parameter.range && editor(toName(parameter.columnName))}
            {message && <StatusMessage className="parameterRow-message" message={message.text} error={message.error} />}
            {menu &&
                <RecordFieldMenu at={menu.at} processId={processId} windowId={windowId} field={parameter} value={values[menu.name] ?? null}
                                 editable={editable && onValueChange !== undefined} locale={locale} resolve={resolve ?? noValue}
                                 onValueChange={(value) => onValueChange?.(menu.name, value)} onRename={(value) => onValueChange?.(menu.name, value)}
                                 onMessage={(text, error) => setMessage({ text, error })} onClose={() => setMenu(undefined)} />}
        </div>
    )
}

const ParameterRow = (props: ParameterRowProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultParameterRow}
        props={props}
    />
}

ParameterRow.key = KEY;
ParameterRow.Default = DefaultParameterRow;

export default ParameterRow;

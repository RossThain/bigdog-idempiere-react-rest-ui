import './infoCriteria.css'
import type {ComponentProps, KeyboardEvent} from "react";
import {DISPLAY_TYPE, type InfoColumn, type RecordValue} from "../../../rest/types";
import type {RecordValues} from "../../domain/fieldValue";
import FormLabel from "../formLabel/FormLabel";
import FormCell from "../formCell/FormCell";
import FieldEditor from "../fieldEditor/FieldEditor";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "infoCriteria" as const;

export interface InfoCriteriaProps extends ComponentProps<"div"> {
    // The criteria shown, in order.
    criteria: InfoColumn[];
    values: RecordValues;
    // Locks every criterion. A search reads the criteria when it starts, so they stay open while it runs.
    readOnly?: boolean;
    // Mandatory criteria a search found empty: marked, as ZK does.
    missing?: string[];
    locale?: string;
    resolve?: (name: string) => string | undefined;
    onValueChange: (name: string, value: RecordValue) => void;
    // Enter in a criterion searches, as in ZK.
    onSearch: () => void;
}

// An info window's criteria, a label and an editor each, filling the width row by row as ZK's
// InfoWindow lays them out.
const DefaultInfoCriteria = ({ className, criteria, values, readOnly = false, missing, locale, resolve, onValueChange, onSearch,
                                 onKeyDown, ...rest }: InfoCriteriaProps) => {
    const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event);
        if(event.key !== "Enter" || event.defaultPrevented || event.target instanceof HTMLTextAreaElement) return;
        event.preventDefault();
        // Leaving the field first lets an editor that commits on blur give its value.
        (event.target as HTMLElement).blur?.();
        setTimeout(onSearch);
    };
    return (
        <div {...rest} className={"infoCriteria" + (className ? " " + className : "")} data-own-enter onKeyDown={keyDown}>
            {criteria.map((column) =>
                <div key={column.id} className="infoCriteria-item">
                    {/* A yes/no's editor has its name itself. */}
                    {column.displayType === DISPLAY_TYPE.yesNo ? <span /> : <FormLabel field={column} mandatory={column.mandatory} />}
                    <FormCell missing={missing?.includes(column.columnName)}
                              title={missing?.includes(column.columnName) ? t("{0} must be filled", column.name) : undefined}>
                        <FieldEditor windowId={0} field={column} value={values[column.columnName] ?? null}
                                     readOnly={readOnly} mandatory={column.mandatory} locale={locale} resolve={resolve}
                                     onValueChange={(value) => onValueChange(column.columnName, value)} />
                    </FormCell>
                </div>)}
        </div>
    )
}

const InfoCriteria = (props: InfoCriteriaProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultInfoCriteria}
        props={props}
    />
}

InfoCriteria.key = KEY;
InfoCriteria.Default = DefaultInfoCriteria;

export default InfoCriteria;

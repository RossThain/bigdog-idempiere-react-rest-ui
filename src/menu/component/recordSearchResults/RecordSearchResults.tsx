import './recordSearchResults.css'
import type {ComponentProps} from "react";
import ISelectorOption from "../../../components/selector/ISelectorOption";
import type {SearchHit} from "../../../rest/recordSearch";
import type {RecordSearch} from "../../domain/useRecordSearch";
import {highlightParts} from "../../domain/menuSearch";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "recordSearchResults" as const;

export interface RecordSearchResultsProps extends ComponentProps<"div"> {
    search: RecordSearch;
    // The text the labels are highlighted with.
    highlight: string;
    // The hit Up and Down moved to, by index; its option's id is `${idPrefix}-${index}`.
    active: number;
    idPrefix: string;
    onActiveChange: (index: number) => void;
    onOpen: (hit: SearchHit) => void;
}

// ZK's Search tab of the global search: the guide to the transaction codes, or the records found,
// under the name of the window each opens in.
const DefaultRecordSearchResults = ({ className, search, highlight, active, idPrefix, onActiveChange, onOpen,
                                      ...rest }: RecordSearchResultsProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    if(search.guide) return <div {...rest} className={appliedClass}>
        {search.guide.map((line) =>
            <div key={line.transactionCode + line.name} className="recordSearchResults-note">/{line.transactionCode} {line.name}</div>)}
    </div>;
    const note = search.error ?? (search.searching ? t("Searching…") : search.hits.length === 0 ? t("No Records found") : undefined);
    return <div {...rest} className={appliedClass}>
        {note && <div className="recordSearchResults-note">{note}</div>}
        {search.hits.map((hit, i) => <div key={`${hit.windowId}:${hit.recordId}`}>
            {(i === 0 || search.hits[i - 1].windowName !== hit.windowName) &&
                <div className="recordSearchResults-window">{hit.windowName}</div>}
            <ISelectorOption id={`${idPrefix}-${i}`} active={i === active}
                             onMouseEnter={() => onActiveChange(i)} onClick={() => onOpen(hit)}>
                {highlightParts(hit.label, highlight).map((part, j) => part.match
                    ? <mark key={j} className="recordSearchResults-match">{part.text}</mark> : part.text)}
            </ISelectorOption>
        </div>)}
    </div>;
}

const RecordSearchResults = (props: RecordSearchResultsProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultRecordSearchResults}
        props={props}
    />
}

RecordSearchResults.key = KEY;
RecordSearchResults.Default = DefaultRecordSearchResults;

export default RecordSearchResults;

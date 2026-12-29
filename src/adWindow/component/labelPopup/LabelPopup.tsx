import './labelPopup.css'
import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from "react";
import {createPortal} from "react-dom";
import IToolbarButton from "../../../components/toolbar/IToolbarButton";
import IInput from "../../../components/input/IInput";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import runEnvRequest from "../../../env/runEnvRequest";
import {assignLabel, getLabelAssignments, removeLabel, searchLabels, type LabelAssignment, type LabelChoice} from "../../../rest/labels";
import {labelColour} from "../../domain/labelColour";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "labelPopup" as const;

// How long typing pauses before the labels are searched.
const SEARCH_DELAY_MS = 300;

export interface LabelPopupProps {
    tableId: number;
    // The shown record, once saved; none disables the button.
    record?: { id: number, uu: string };
    onError: (text: string) => void;
}

// ZK's toolbar Label (LabelAction): a button, pressed while the record has labels, opening a popup
// with a box to search the client's labels or create one, which puts the chosen label on the
// record, and the record's labels, each with an x taking it off. Label and category styles
// (AD_LabelStyle) aren't applied, only the automatic colour.
const DefaultLabelPopup = ({ tableId, record, onError }: LabelPopupProps) => {
    const [ assigned, setAssigned ] = useState<LabelAssignment[]>([]);
    const [ place, setPlace ] = useState<CSSProperties>();
    const [ text, setText ] = useState("");
    const [ choices, setChoices ] = useState<LabelChoice[]>([]);
    const [ selected, setSelected ] = useState(0);
    const [ reads, setReads ] = useState(0);
    const anchor = useRef<HTMLSpanElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const open = place !== undefined;
    const recordUu = record?.uu;

    // The record's labels, read again after each change.
    useEffect(() => {
        let cancelled = false;
        if(!recordUu) {
            setAssigned([]);
            return;
        }
        runEnvRequest((authToken) => getLabelAssignments(authToken, tableId, recordUu))
            .then((read) => { if(!cancelled) setAssigned(read); })
            .catch((error: unknown) => { if(!cancelled) onError(String(error)); });
        return () => { cancelled = true; };
        // onError may be a new function each render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tableId, recordUu, reads]);

    // A record changing closes the popup.
    useEffect(() => setPlace(undefined), [recordUu]);

    useEffect(() => {
        if(text.trim() === "") {
            setChoices([]);
            return;
        }
        let cancelled = false;
        const timer = setTimeout(() => {
            runEnvRequest((authToken) => searchLabels(authToken, tableId, text.trim()))
                .then((found) => {
                    if(cancelled) return;
                    setChoices(found);
                    const exact = found.findIndex((choice) => choice.name.toUpperCase() === text.trim().toUpperCase());
                    setSelected(Math.max(exact, 0));
                })
                .catch((error: unknown) => { if(!cancelled) onError(String(error)); });
        }, SEARCH_DELAY_MS);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
        // onError may be a new function each render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [text, tableId]);

    useEffect(() => {
        if(!open) return;
        const close = (event: Event) => {
            const target = event.target as Node;
            if(panel.current?.contains(target) || anchor.current?.contains(target)) return;
            setPlace(undefined);
        };
        document.addEventListener("pointerdown", close);
        window.addEventListener("resize", close);
        return () => {
            document.removeEventListener("pointerdown", close);
            window.removeEventListener("resize", close);
        };
    }, [open]);

    const toggle = () => {
        setText("");
        if(open || !anchor.current) return setPlace(undefined);
        const box = anchor.current.getBoundingClientRect();
        // From the button's left edge, or up to the screen's right edge where that is too near.
        setPlace(box.left > document.documentElement.clientWidth / 2
            ? { top: box.bottom, right: 0 } : { top: box.bottom, left: box.left });
    };

    const choose = (choice: LabelChoice | undefined) => {
        if(!record || !choice?.allowed) return;
        runEnvRequest((authToken) => assignLabel(authToken, tableId, record.id, record.uu, choice, assigned))
            .then(() => {
                setText("");
                setReads((count) => count + 1);
            })
            .catch((error: unknown) => onError(String(error)));
    };

    const remove = (assignment: LabelAssignment) => {
        runEnvRequest((authToken) => removeLabel(authToken, assignment.id))
            .then(() => setReads((count) => count + 1))
            .catch((error: unknown) => onError(String(error)));
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if(event.key === "Escape") setPlace(undefined);
        else if(event.key === "ArrowDown") setSelected((index) => Math.min(index + 1, choices.length - 1));
        else if(event.key === "ArrowUp") setSelected((index) => Math.max(index - 1, 0));
        else if(event.key === "Enter") choose(choices[selected]);
        else return;
        event.preventDefault();
    };

    return (
        <span ref={anchor} className={KEY}>
            <IToolbarButton title={t("Label")} disabled={!record} pressed={open || assigned.length > 0} onClick={toggle}>
                <IIcon glyph={GLYPH.tag} />
            </IToolbarButton>
            {open && createPortal(
                <div ref={panel} role="dialog" aria-label={t("Label")} className={KEY + "-panel"} style={place}>
                    <IInput className={KEY + "-search"} value={text} autoFocus placeholder={t("Type to Search or Create")}
                            onInputChange={setText} onKeyDown={onKeyDown} />
                    {choices.length > 0 &&
                        <ul role="listbox" className={KEY + "-choices"}>
                            {choices.map((choice, index) =>
                                <li key={choice.labelId ?? "new"} role="option" aria-selected={index === selected}
                                    aria-disabled={!choice.allowed}
                                    className={KEY + "-choice" + (index === selected ? " selected" : "") + (choice.allowed ? "" : " disabled")}
                                    onMouseEnter={() => setSelected(index)} onClick={() => choose(choice)}>
                                    <span style={{ color: labelColour(choice.name) }}>{choice.name}</span>
                                    {choice.labelId !== undefined && <span className={KEY + "-used"}>({choice.used})</span>}
                                    <span className={KEY + "-mark"}>
                                        {choice.labelId === undefined && <IIcon glyph={GLYPH.add} />}
                                        {!choice.allowed && <IIcon glyph={GLYPH.notAllowed} />}
                                    </span>
                                </li>)}
                        </ul>}
                    <div className={KEY + "-pills"}>
                        {assigned.map((assignment) =>
                            <span key={assignment.id} className={KEY + "-pill"}>
                                <span style={{ color: labelColour(assignment.name) }}>{assignment.name}</span>
                                <span role="button" title={t("Remove")} className={KEY + "-remove"} onClick={() => remove(assignment)}>x</span>
                            </span>)}
                    </div>
                </div>, document.body)}
        </span>
    );
}

const LabelPopup = (props: LabelPopupProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLabelPopup}
        props={props}
    />
}

LabelPopup.key = KEY;
LabelPopup.Default = DefaultLabelPopup;

export default LabelPopup;

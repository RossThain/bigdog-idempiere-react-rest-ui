import './searchLookupEditor.css'
import {useState, type KeyboardEvent} from "react";
import type {FieldEditorProps} from "../../../registry/fieldEditors";
import IInput from "../../../components/input/IInput";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import type {LookupChoice} from "../../../rest/lookups";
import useLookup from "../../domain/useLookup";
import lookupInfoWindow from "../../domain/lookupInfoWindow";
import type {GeneralSearch} from "../../../rest/generalInfo";
import {startInfo, type InfoStart} from "../../domain/infoStart";
import useEnv from "../../../env/useEnv";
import LookupEditor from "../lookupEditor/LookupEditor";
import LookupSearchButton from "../lookupSearchButton/LookupSearchButton";
import InfoLookupDialog from "../infoLookupDialog/InfoLookupDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "searchLookupEditor" as const;

// The button's icon, by the field's table (`WSearchEditor.init`).
const ICONS: Record<string, Glyph> = { C_BPartner: GLYPH.user, M_Product: GLYPH.cart };

// What a search opens: the info window of the field's table, or for one that has none, ZK's general search.
interface Opened { infoWindowId?: number; general?: GeneralSearch }

// A search field (business partner, product...): as ZK's, type the start of the record's search
// key or name and press Enter or leave the field. What was typed is searched in the table's info
// window, or in the general search when it has none; one record found is chosen, else it opens over
// the window with what it found, as the search button opens it. Emptied, the value is cleared.
// Enter in the empty field opens it too, as ZK's.
const DefaultSearchLookupEditor = (props: FieldEditorProps) => {
    const { field, value, readOnly, onValueChange, onValuesChange, resolve } = props;
    const editable = !readOnly && onValueChange !== undefined;
    const lookup = useLookup(field, resolve, editable);
    const context = useEnv((state) => state.context);
    // What is being typed; null when showing the value.
    const [ typed, setTyped ] = useState<string | null>(null);
    // The search, open with what it was opened with.
    const [ dialog, setDialog ] = useState<Opened & { text: string; started?: InfoStart; error?: string }>();
    // The search for what was typed is running: Enter then leaving the field runs it once.
    const [ finding, setFinding ] = useState(false);

    if(!editable || lookup.source === null) return <LookupEditor {...props} />;
    const source = lookup.source;

    const shown = typeof value === "object" && value !== null ? value.identifier : "";
    const choose = (choice: LookupChoice | null) => {
        onValueChange(choice && { id: choice.id, identifier: choice.name });
        setTyped(null);
        setDialog(undefined);
    };
    const displayColumns = source?.displayColumns.map((column) => column.name) ?? [];
    const opened = async (): Promise<Opened> => {
        const infoWindowId = await lookupInfoWindow(source!).catch(() => undefined);
        return infoWindowId !== undefined ? { infoWindowId } : { general: {
            source: source!, validationRuleId: field.validationRuleId, context: JSON.parse(lookup.contextKey) as Record<string, string>,
        } };
    };
    const show = (what: Opened, text: string, started?: InfoStart, error?: string) => {
        setTyped(null);
        setDialog({ ...what, text, started, error });
    };
    const openInfo = (text: string) => {
        if(source) void opened().then((what) => show(what, text));
    };
    const refused = "That record can't be chosen for this field.";
    // An info window's records still have to pass the field's validation rule, which `/infos`
    // can't apply: the server checks each as it does for the lookup's own search. Several go to
    // onValuesChange where the field can take them, else the first is taken.
    const chooseFromInfo = (ids: number[]) => {
        const wanted = onValuesChange ? ids : ids.slice(0, 1);
        Promise.all(wanted.map((id) => lookup.check(id)))
            .then((choices) => {
                if(choices.some((choice) => !choice)) {
                    setDialog((open) => open && { ...open, error: refused });
                    return;
                }
                const chosen = choices as LookupChoice[];
                if(chosen.length === 1) return choose(chosen[0]);
                onValuesChange!(chosen.map((choice) => ({ id: choice.id, identifier: choice.name })));
                setTyped(null);
                setDialog(undefined);
            })
            .catch((error: unknown) => setDialog((open) => open && { ...open, error: String(error) }));
    };
    const keyOf = (start: InfoStart): number | undefined => {
        const records = start.found?.records;
        if(!source || records?.length !== 1 || start.found?.hasNextPage) return undefined;
        const value = records[0].values[source.keyColumn];
        const id = typeof value === "object" && value !== null ? value.id : value;
        return typeof id === "number" ? id : undefined;
    };
    const find = () => {
        if(typed === null || dialog || finding) return;
        if(typed.trim() === "") {
            choose(null);
            return;
        }
        if(!source) return;
        const text = typed;
        setFinding(true);
        void opened().then((what) => startInfo(what.infoWindowId, context, { resolve, queryValue: { text, displayColumns }, general: what.general })
            .then((start) => {
                const id = keyOf(start);
                if(id === undefined) {
                    show(what, text, start);
                    return;
                }
                return lookup.check(id).then((choice) => {
                    if(choice) choose(choice);
                    else show(what, text, start, refused);
                });
            })
            .catch(() => show(what, text)))
            .finally(() => setFinding(false));
    };
    const onKeyDown = (event: KeyboardEvent) => {
        // With nothing typed there is nothing to find: Enter is left to what holds the field, when it
        // uses it (`data-own-enter`: the Quick Form, an info window's criteria).
        const empty = typed === null ? shown === "" : typed.trim() === "";
        if(event.key === "Enter" && empty && !event.currentTarget.closest("[data-own-enter]")) {
            event.preventDefault();
            openInfo("");
        } else if(event.key === "Enter" && typed !== null) {
            event.preventDefault();
            find();
        } else if(event.key === "Escape" && typed !== null) {
            event.preventDefault();
            setTyped(null);
        }
    };

    return (
        <div className="searchLookupEditor">
            <IInput className="fieldEditor" style={props.style} value={typed ?? shown}
                    placeholder={field.placeholder}
                    // For the Quick Form, which waits for the typed text to become a record, and leaves
                    // the keys to an open info window (that isn't inside the field in the page).
                    aria-busy={finding || undefined} data-unresolved={typed !== null || undefined}
                    data-info-open={dialog !== undefined || undefined}
                    onInputChange={setTyped}
                    onKeyDown={onKeyDown}
                    onBlur={find} />
            {/* Pressed, it keeps the focus in the text, so leaving it doesn't search as well. */}
            <LookupSearchButton glyph={ICONS[source?.tableName ?? ""] ?? GLYPH.ellipsisV}
                                onMouseDown={(event) => event.preventDefault()} onClick={() => openInfo(typed ?? shown)} />
            {dialog && source &&
                <InfoLookupDialog infoWindowId={dialog.infoWindowId} general={dialog.general} keyColumn={source.keyColumn} text={dialog.text}
                                  displayColumns={displayColumns} resolve={resolve} started={dialog.started}
                                  error={dialog.error}
                                  onChoose={chooseFromInfo} onCancel={() => setDialog(undefined)} />}
        </div>
    );
}

const SearchLookupEditor = (props: FieldEditorProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultSearchLookupEditor}
        props={props}
    />
}

SearchLookupEditor.key = KEY;
SearchLookupEditor.Default = DefaultSearchLookupEditor;

export default SearchLookupEditor;

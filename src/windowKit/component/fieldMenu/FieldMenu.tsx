import {useEffect, useState} from "react";
import IContextMenu, {type IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import runEnvRequest from "../../../env/runEnvRequest";
import {useContextValue} from "../../../env/useEnv";
import {getLookupChoice} from "../../../rest/lookups";
import type {FieldDefinition, RecordValue} from "../../../rest/types";
import {FIELD_MENU_ORDER, fieldMenuEntries, type FieldMenuEntry} from "../../domain/fieldMenu";
import {formatValue} from "../../domain/fieldValue";
import {refreshLookup} from "../../domain/lookupRefresh";
import {lookupSource} from "../../domain/lookups";
import {canZoom, useLookupZoom} from "../../domain/useZoom";
import TextEditorDialog from "../textEditorDialog/TextEditorDialog";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "fieldMenu" as const;

export interface FieldMenuProps {
    at: IContextMenuPoint;
    field: FieldDefinition;
    value: RecordValue;
    readOnly: boolean;
    locale?: string;
    // Whether the field is on the sales side, for a zoom to choose the window by.
    isSOTrx: boolean;
    // The text is HTML: its editor opens showing it so.
    html?: boolean;
    // What only a window's field has, for it to do; one with no `onClick` shows disabled.
    more?: { entry: FieldMenuEntry; onClick?: () => void }[];
    onValueChange?: (value: RecordValue) => void;
    // ReQuery found the value's record under another name.
    onRename?: (value: RecordValue) => void;
    onMessage?: (text: string) => void;
    // It was left, or what was chosen is done; not called when one of `more` is chosen.
    onClose: () => void;
}

const LOOKS: Record<FieldMenuEntry, { label: string; glyph: Glyph }> = {
    zoom: { label: "Zoom", glyph: GLYPH.zoom },
    refresh: { label: "ReQuery", glyph: GLYPH.refresh },
    preference: { label: "Value Preference", glyph: GLYPH.valuePreference },
    new: { label: "New", glyph: GLYPH.add },
    update: { label: "Update", glyph: GLYPH.users },
    location: { label: "Show Location", glyph: GLYPH.location },
    editor: { label: "Editor", glyph: GLYPH.edit },
    changeLog: { label: "Change Log", glyph: GLYPH.changeLog },
};

// A field's right-click menu, as ZK's WEditorPopupMenu. Zoom, ReQuery and Editor work for any field, a
// process parameter's too; the rest are the window's.
const DefaultFieldMenu = ({ at, field, value, readOnly, locale, isSOTrx, html, more = [], onValueChange, onRename, onMessage, onClose }: FieldMenuProps) => {
    const roleId = String(useContextValue("#AD_Role_ID") ?? "");
    const zoomTo = useLookupZoom();
    // Undefined until known: the menu waits for it, so it doesn't change under the mouse.
    const [ zooms, setZooms ] = useState<boolean>();
    const [ editing, setEditing ] = useState(false);
    useEffect(() => {
        let cancelled = false;
        canZoom(field, roleId).catch(() => false).then((can) => { if(!cancelled) setZooms(can); });
        return () => { cancelled = true; };
    }, [field, roleId]);

    if(editing) return <TextEditorDialog title={field.name} text={formatValue(field, value, locale)} readOnly={readOnly || !onValueChange}
                                         maxLength={field.fieldLength} html={html} onClose={onClose}
                                         onSave={(text) => {
                                             onValueChange?.(text === "" ? null : text);
                                             onClose();
                                         }} />;
    if(zooms === undefined) return null;

    const zoom = () => {
        onClose();
        zoomTo(field, value, isSOTrx)
            .then((opened) => { if(!opened) onMessage?.(t("This {0} has no window to open it in.", field.name)); })
            .catch((error: unknown) => onMessage?.(String(error)));
    };
    const refresh = () => {
        onClose();
        refreshLookup(field);
        const id = typeof value === "object" && value !== null ? value.id : undefined;
        if(!onRename || typeof id !== "number") return;
        lookupSource(field)
            .then((source) => source && runEnvRequest((authToken) => getLookupChoice(authToken, source, id)))
            .then((choice) => { if(choice && choice.name !== (value as { identifier: string }).identifier) onRename({ id, identifier: choice.name }); })
            .catch((error: unknown) => onMessage?.(String(error)));
    };
    const own: Partial<Record<FieldMenuEntry, () => void>> = { zoom: zooms ? zoom : undefined, refresh, editor: () => setEditing(true) };
    const offered = fieldMenuEntries(field);
    const items = FIELD_MENU_ORDER.filter((entry) => offered.includes(entry) && (own[entry] || more.some((given) => given.entry === entry)))
        .map((entry) => ({
            key: entry, label: t(LOOKS[entry].label), icon: <IIcon glyph={LOOKS[entry].glyph} />,
            onClick: own[entry] ?? more.find((given) => given.entry === entry)?.onClick,
        }));
    if(items.length === 0) return null;
    return <IContextMenu at={at} items={items} aria-label={field.name} onClose={(chosen) => { if(!chosen) onClose(); }} />;
}

const FieldMenu = (props: FieldMenuProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFieldMenu}
        props={props}
    />
}

FieldMenu.key = KEY;
FieldMenu.Default = DefaultFieldMenu;

export default FieldMenu;

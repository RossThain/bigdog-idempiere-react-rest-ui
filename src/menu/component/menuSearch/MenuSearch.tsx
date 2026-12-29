import './menuSearch.css'
import {type ComponentProps, type KeyboardEvent, useEffect, useId, useMemo, useRef, useState} from "react";
import IInput from "../../../components/input/IInput";
import ISelectorList from "../../../components/selector/ISelectorList";
import ISelectorOption from "../../../components/selector/ISelectorOption";
import type {MenuNode} from "../../../rest/types";
import useMenu, {useLoadMenu} from "../../domain/useMenu";
import {entryForEnter, FIRST_RESULTS, hitForEnter, orderEntries, recordSearchText, searchEntries} from "../../domain/menuSearch";
import useRecordSearch from "../../domain/useRecordSearch";
import RecordSearchResults from "../recordSearchResults/RecordSearchResults";
import type {SearchHit} from "../../../rest/recordSearch";
import {MENU_ACTION} from "../../../rest/types";
import MenuSearchResult from "../menuSearchResult/MenuSearchResult";
import {useOpenEntry, type OpenOptions} from "../../../registry/openers";
import MenuSearchButton from "../menuSearchButton/MenuSearchButton";
import MenuSearchTabs, {type MenuSearchTab} from "../menuSearchTabs/MenuSearchTabs";
import MenuSearchEmpty from "../menuSearchEmpty/MenuSearchEmpty";
import {MEDIA, useMediaQuery} from "../../../theme/media";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "menuSearch" as const;

export interface MenuSearchProps extends ComponentProps<"div"> {
    onOpen: (entry: MenuNode, options?: OpenOptions) => void;
}

// ZK's global search, Menu part (`GlobalSearch`, `MenuSearchController`): focusing the box drops
// down every menu entry, recently opened first, then by name. Typing narrows it: under 3 characters
// to names starting with the text, from 3 to names containing it, the text highlighted. 50 show,
// then a "..." row loads the rest. Up and Down move through the list and put the entry's name in the
// box; Enter opens the entry named exactly that, else the first starting with it (3+ characters);
// a click opens one. Alt+G focuses the box. The Search tab searches records instead
// (`DocumentSearchController`); typing "/" switches to it, as ZK does.
const DefaultMenuSearch = ({ className, onOpen, ...rest }: MenuSearchProps) => {
    useLoadMenu();
    const leaves = useMenu((state) => state.leaves);
    const recentIds = useMenu((state) => state.recent.ids);
    const refreshRecent = useMenu((state) => state.refreshRecent);
    const opened = useMenu((state) => state.opened);
    const favourites = useMenu((state) => state.favourites.nodes);
    const toggleFavourite = useMenu((state) => state.toggleFavourite);
    const favouriteIds = useMemo(() => new Set(favourites.map((node) => node.menuId)), [favourites]);

    // `text` is what the box shows, `query` what was last typed: moving through the list puts the
    // entry's name in the box without searching for it.
    const [ text, setText ] = useState("");
    const [ query, setQuery ] = useState("");
    const [ open, setOpen ] = useState(false);
    const [ active, setActive ] = useState(-1);
    const [ showAll, setShowAll ] = useState(false);
    const [ tab, setTab ] = useState<MenuSearchTab>("menu");
    const records = useRecordSearch(query, open && tab === "search");
    const openRecordEntry = useOpenEntry();
    const compact = useMediaQuery(MEDIA.compact);
    const touch = useMediaQuery(MEDIA.touch);
    const root = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const listId = useId();

    const ordered = useMemo(() => orderEntries(leaves, recentIds), [leaves, recentIds]);
    const results = useMemo(() => searchEntries(ordered, query), [ordered, query]);
    const shown = showAll ? results : results.slice(0, FIRST_RESULTS);
    const hasMore = shown.length < results.length;

    useEffect(() => {
        const onKey = (e: globalThis.KeyboardEvent) => {
            if(e.altKey && !e.ctrlKey && e.key.toLowerCase() === "g") {
                e.preventDefault();
                input.current?.focus();
            }
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    // A tap elsewhere closes it: on a touch screen that doesn't always take the focus from the box.
    useEffect(() => {
        if(!open) return;
        const onDown = (e: PointerEvent) => {
            if(!root.current?.contains(e.target as Node)) input.current?.blur();
        }
        document.addEventListener("pointerdown", onDown);
        return () => document.removeEventListener("pointerdown", onDown);
    }, [open]);

    const openEntry = (entry: MenuNode, options?: OpenOptions) => {
        setText(entry.name);
        setOpen(false);
        input.current?.blur();
        opened(entry);
        onOpen(entry, options);
    }

    // A found record opens in its window, as ZK's zoom does.
    const openHit = (hit: SearchHit) => {
        setText("");
        setQuery("");
        setOpen(false);
        input.current?.blur();
        openRecordEntry?.({ id: 0, name: hit.windowName, action: MENU_ACTION.window, targetId: hit.windowId,
            isSOTrx: hit.isSOTrx, children: [] }, { id: hit.recordId, tableId: hit.tableId, context: {} });
    }

    const loadMore = () => {
        setShowAll(true);
        setActive(FIRST_RESULTS);
    }

    const moveTo = (index: number) => {
        setActive(index);
        if(tab === "search") {
            if(records.hits[index]) setText(records.hits[index].label);
            return;
        }
        if(index === shown.length) loadMore();
        else if(shown[index]) setText(shown[index].name);
    }

    const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        switch(e.key) {
            case "ArrowDown":
                e.preventDefault();
                if(!open) setOpen(true);
                else if(tab === "search") { if(active + 1 < records.hits.length) moveTo(active + 1); }
                else if(active < 0 && (shown.length || hasMore)) moveTo(0);
                else if(active + 1 < shown.length + (hasMore ? 1 : 0)) moveTo(active + 1);
                break;
            case "ArrowUp":
                e.preventDefault();
                if(open && active > 0) moveTo(active - 1);
                break;
            case "Enter": {
                e.preventDefault();
                if(tab === "search") {
                    const hit = hitForEnter(records.hits, text);
                    if(hit) openHit(hit);
                    break;
                }
                const entry = entryForEnter(shown, text);
                if(entry) openEntry(entry);
                break;
            }
            case "Escape":
                if(open) {
                    e.preventDefault();
                    setOpen(false);
                }
                break;
        }
    }

    const onTextChange = (value: string) => {
        if(value.startsWith("/")) setTab("search");
        setText(value);
        setQuery(value.trim());
        setActive(-1);
        setShowAll(false);
        setOpen(true);
    }

    const onFocus = () => {
        setOpen(true);
        refreshRecent();
    }

    return (
        <div {...rest} ref={root} className={"menuSearch" + (open ? " open" : "") + (className ? " " + className : "")}>
            <div className="menuSearch-field">
                <IInput ref={input} className="menuSearch-input" placeholder={touch ? t("Search") : "Alt+G"} title="Alt+G"
                    aria-label={t("Search the menu")} role="combobox" aria-expanded={open} aria-controls={listId}
                    aria-autocomplete="list" autoComplete="off"
                    aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
                    value={text} onInputChange={onTextChange} onKeyDown={onKeyDown} onFocus={onFocus}
                    onBlur={() => setOpen(false)} />
                <MenuSearchButton closes={compact && open} onMouseDown={(e) => { e.preventDefault(); if(compact && open) return input.current?.blur(); input.current?.focus(); setOpen(true); }} />
            </div>
            {/* ZK's popup holds a tab box: menu entries, or records. */}
            {open && <div className="menuSearch-popup" onMouseDown={(e) => e.preventDefault()}>
                <MenuSearchTabs selected={tab} onTabSelect={(next) => { setTab(next); setActive(-1); }} />
                {tab === "search" ? <ISelectorList id={listId} className="menuSearch-list">
                    <RecordSearchResults search={records} highlight={recordSearchText(query)} active={active}
                        idPrefix={listId} onActiveChange={setActive} onOpen={openHit} />
                </ISelectorList> : <ISelectorList id={listId} className="menuSearch-list">
                {shown.map((entry, i) =>
                    <ISelectorOption key={entry.id} id={`${listId}-${i}`} active={i === active}
                        title={entry.description} onMouseEnter={() => setActive(i)} onClick={() => openEntry(entry)}>
                        <MenuSearchResult entry={entry} highlight={query}
                            favourite={favouriteIds.has(entry.id)} onFavouriteToggle={() => toggleFavourite(entry.id)}
                            onNewRecord={() => openEntry(entry, { newRecord: true })} />
                    </ISelectorOption>)}
                {hasMore && <ISelectorOption id={`${listId}-${shown.length}`} active={active === shown.length}
                    onMouseEnter={() => setActive(shown.length)} onClick={loadMore}>...</ISelectorOption>}
                {results.length === 0 && <MenuSearchEmpty />}
                </ISelectorList>}
            </div>}
        </div>
    )
}

const MenuSearch = (props: MenuSearchProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuSearch}
        props={props}
    />
}

MenuSearch.key = KEY;
MenuSearch.Default = DefaultMenuSearch;

export default MenuSearch;

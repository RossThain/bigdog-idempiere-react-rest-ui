import {createContext, useContext, type ComponentType} from "react";
import type {MenuNode, RecordValue} from "../rest/types";
import type {Context} from "../env/context";

// What opens a menu entry in its tab, by the entry's action (`MENU_ACTION`: "W" a window, "P" a
// process...). One is registered through OpenerProvider; an action with none registered
// shows a placeholder.
export interface OpenerProps {
    entry: MenuNode;
    // The record it opens for, when a window's button opens it rather than the menu.
    record?: OpenerRecord;
    // Given when it shows over something else, such as a window: closes it.
    onClose?: () => void;
    // Run at once if there is nothing to ask, as a window's Print does.
    autoStart?: boolean;
    // Open on a new record, as ZK's "+" on a window entry does.
    newRecord?: boolean;
    // The new record's values besides its defaults, as ZK's New Request sets the record it is for.
    newValues?: Record<string, RecordValue>;
    // Show only these records in the first tab (an OData $filter), as ZK opens a window with an
    // MQuery: a toolbar's Requests or Zoom Across.
    filter?: string;
}

// How an entry is to open, besides its record.
export interface OpenOptions {
    newRecord?: boolean;
    newValues?: Record<string, RecordValue>;
    filter?: string;
}

// A window's record, as ZK starts a process from a button: the process runs for it, and its
// defaults and logic read the window's values.
export interface OpenerRecord {
    id: number;
    tableId: number;
    // The record's values and those of the tabs above it, by column name, nearest first.
    context: Context;
    // The window it is shown in, whose preferences a process's parameters follow.
    windowId?: number;
}

export type Openers = Partial<Record<string, ComponentType<OpenerProps>>>;

export const OpenerContext = createContext<Openers>({});

export const useOpener = (action?: string) => {
    const openers = useContext(OpenerContext);
    return action ? openers[action] : undefined;
}

// Opens an entry in the shell's tabs, for a record when one is given, as ZK's zoom opens a window
// at a record. The shell provides it; a feature calls it to open another, without importing it.
export type OpenEntry = (entry: MenuNode, record?: OpenerRecord, options?: OpenOptions) => void;

export const OpenEntryContext = createContext<OpenEntry | undefined>(undefined);

// Undefined outside the shell, where nothing can be opened.
export const useOpenEntry = () => useContext(OpenEntryContext);

// Sets the title of the shell tab an entry shows in, as ZK's window names its record there;
// undefined puts back the entry's name. The shell provides one to each tab.
export type SetTabTitle = (title?: string) => void;

export const TabTitleContext = createContext<SetTabTitle | undefined>(undefined);

// Undefined outside a shell tab.
export const useSetTabTitle = () => useContext(TabTitleContext);

// Tells the shell tab an entry shows in that it has edits closing it would lose, so that its close
// button asks first. The shell provides one to each tab.
export type SetTabUnsaved = (unsaved: boolean) => void;

export const TabUnsavedContext = createContext<SetTabUnsaved | undefined>(undefined);

// Undefined outside a shell tab.
export const useSetTabUnsaved = () => useContext(TabUnsavedContext);

// Closes the shell tab an entry shows in, as ZK's window closes itself (cancelling its first Find),
// without asking.
export type CloseTab = () => void;

export const TabCloseContext = createContext<CloseTab | undefined>(undefined);

// Undefined outside a shell tab.
export const useCloseTab = () => useContext(TabCloseContext);

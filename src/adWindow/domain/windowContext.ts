// What a `@Variable@` in a tab's logic reads: a port of iDempiere's `DefaultEvaluatee` as
// `GridField` uses it. Plain TypeScript.
//
// iDempiere keeps a context per window, which each tab's current record writes into as the user
// moves around. Here it is worked out from the records instead: the tab's own record, then its
// parent's, up to the first tab, then the values the window was opened with.
//
//   @Column@         the tab's record, then the tabs above it, then the window
//   @Column:value@   the same, with a value for when it is empty
//   @~Column@        the same as @Column@
//   @1|Column@       the record of tab 1 (counted from 0), then the window
//   @Record_ID@      the tab's key
//   @#Name@, @$Name@, @+Name@, @P|Name@   the login context, never a record
//
// Not covered, as they read other records on the server: `@Column.Other@` (a column of the record
// an id points to) and `@Column<format>@`. They read as "".

import type {Context} from "../../env/context";
import {contextText} from "../../windowKit/domain/fieldValue";
import type {VariableResolver} from "../../windowKit/domain/logicEvaluator";
import {tabChain, type WindowState} from "./windowState";

export const windowResolver = (state: WindowState, tabIndex: number, loginContext: Context): VariableResolver =>
    (variable) => {
        if(isUnsupported(variable)) return "";
        let name = variable;
        let defaultValue: string | undefined;
        const colon = name.indexOf(":");
        if(colon >= 0) {
            defaultValue = name.slice(colon + 1);
            name = name.slice(0, colon);
        }
        const value = resolve(state, tabIndex, loginContext, name);
        return value === "" && defaultValue !== undefined ? defaultValue : value;
    };

const resolve = (state: WindowState, tabIndex: number, loginContext: Context, name: string): string => {
    if(isGlobal(name)) return contextText(loginContext[name]);

    // The tab's own record, for a column the tab has a field for.
    const own = recordValue(state, tabIndex, name);
    if(own !== "") return own;

    if(name.toLowerCase() === "record_id") {
        const key = state.definition.tabs[tabIndex].keyColumnName;
        return key ? recordValue(state, tabIndex, key) : "";
    }

    const tabNo = /^(\d+)\|(.+)$/.exec(name);
    if(tabNo) {
        const column = tabNo[2].slice(tabNo[2].lastIndexOf("|") + 1);
        const index = Number(tabNo[1]);
        const value = index < state.tabs.length ? recordValue(state, index, column) : "";
        return value !== "" ? value : windowValue(state, tabIndex, column);
    }

    return windowValue(state, tabIndex, name.startsWith("~") ? name.slice(1) : name);
}

// The tabs above this one, nearest first, then the values the window was opened with.
const windowValue = (state: WindowState, tabIndex: number, name: string): string => {
    for(const index of tabChain(state.definition, tabIndex)) {
        const value = recordValue(state, index, name);
        if(value !== "") return value;
    }
    return contextText(state.context[name]);
}

const recordValue = (state: WindowState, tabIndex: number, columnName: string): string => {
    const hasField = state.definition.tabs[tabIndex].fields.some((field) => field.columnName === columnName);
    return hasField ? contextText(state.tabs[tabIndex].values[columnName]) : "";
}

const isGlobal = (name: string) => /^[#$+]/.test(name) || name.startsWith("P|");

// `Column.Other` on an id column, or `Column<format>`.
const isUnsupported = (name: string) =>
    /^[^.]*_ID(:[^.]+)?\./.test(name) || (name.indexOf("<") > 0 && name.endsWith(">"));

// The window's values as a context, as ZK's window context holds them for a process a button
// starts: the values it was opened with, then each tab's record (its fields) from the first down to this one,
// so the nearest tab wins. `Record_ID` is this tab's key.
export const recordContext = (state: WindowState, tabIndex: number): Context => {
    const context: Context = { ...state.context };
    for(const index of tabChain(state.definition, tabIndex).reverse()) {
        for(const { columnName } of state.definition.tabs[index].fields) {
            const text = recordValue(state, index, columnName);
            if(text !== "") context[columnName] = text;
        }
    }
    const saved = state.tabs[tabIndex].saved;
    if(saved) context.Record_ID = saved.id;
    return context;
}

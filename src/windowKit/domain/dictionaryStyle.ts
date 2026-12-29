// A field's dictionary style (AD_FieldStyle_ID, AD_LabelStyle_ID) as CSS for React, as `MStyle.buildStyle`
// builds it for `WEditor`: its inline lines whose display logic holds, joined. A line for a named ZK theme
// is skipped, and so is a style that is a ZK class name (@sclass=, @zclass=): neither means anything here.
// Plain TypeScript.

import type {CSSProperties} from "react";
import type {StyleLine} from "../../rest/types";
import {logicHolds} from "./fieldLogic";
import type {VariableResolver} from "./logicEvaluator";

export const buildStyle = (lines: StyleLine[] | undefined, resolve: VariableResolver): string => {
    let style = "";
    for(const line of lines ?? []) {
        const text = line.inlineStyle;
        // A CSS rule is for a class, not inline use.
        if(text === "" || (text.indexOf("{") > 0 && text.endsWith("}"))) continue;
        if(line.theme !== "") continue;
        if(logicHolds(line.displayLogic, resolve) === false) continue;
        if(style !== "" && !style.endsWith(";")) style += "; ";
        style += text;
    }
    return style;
}

export const dictionaryStyle = (lines: StyleLine[] | undefined, resolve: VariableResolver): CSSProperties | undefined => {
    const style = buildStyle(lines, resolve);
    if(style === "" || /^@[sz]class=/i.test(style)) return undefined;
    const properties: Record<string, string> = {};
    for(const declaration of style.split(";")) {
        const colon = declaration.indexOf(":");
        if(colon <= 0) continue;
        const name = declaration.slice(0, colon).trim().toLowerCase();
        const value = declaration.slice(colon + 1).trim();
        if(name === "" || value === "") continue;
        // React wants camel case, except for custom properties.
        properties[name.startsWith("--") ? name : name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
    }
    return Object.keys(properties).length === 0 ? undefined : properties as CSSProperties;
}

// The editor variables ZK's style logic can read (`WEditor.EvaluateeWrapper`), then the record's.
export const editorResolver = (resolve: VariableResolver | undefined, editor: {
    gridView: boolean; readOnly: boolean; zoomable: boolean; mandatory: boolean;
}): VariableResolver => (name) => {
    const yn = (value: boolean) => value ? "Y" : "N";
    if(name === "_Editor_IsGridView") return yn(editor.gridView);
    if(name === "_Editor_IsReadOnly") return yn(editor.readOnly);
    if(name === "_Editor_IsZoomable") return yn(editor.zoomable);
    if(name === "_Editor_IsMandatory") return yn(editor.mandatory);
    return resolve?.(name);
}

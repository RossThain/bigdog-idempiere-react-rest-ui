import {describe, expect, it} from "vitest";
import {buildStyle, dictionaryStyle, editorResolver} from "./dictionaryStyle";

const line = (inlineStyle: string, displayLogic = "", theme = "") => ({ inlineStyle, displayLogic, theme });
const form = editorResolver(undefined, { gridView: false, readOnly: false, zoomable: false, mandatory: false });
const grid = editorResolver(undefined, { gridView: true, readOnly: false, zoomable: false, mandatory: false });

describe("dictionaryStyle", () => {
    it("applies a line only where its display logic holds", () => {
        const bold = [line("font-weight: bold;", "@_Editor_IsGridView@=N")];
        expect(dictionaryStyle(bold, form)).toEqual({ fontWeight: "bold" });
        expect(dictionaryStyle(bold, grid)).toBeUndefined();
    });

    it("joins lines and skips theme lines, CSS rules and ZK class names", () => {
        expect(buildStyle([line("color: red"), line("width: 320px;"), line("height: 1px", "", "iceblue_c"),
            line(".x { color: blue }")], form)).toBe("color: red; width: 320px;");
        expect(dictionaryStyle([line("@sclass=bold")], form)).toBeUndefined();
    });

    it("keeps custom properties as they are", () => {
        expect(dictionaryStyle([line("--x: 1px; background-color: #fff")], form))
            .toEqual({ "--x": "1px", backgroundColor: "#fff" });
    });
});

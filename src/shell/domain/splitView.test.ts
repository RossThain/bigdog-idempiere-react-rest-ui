import {describe, expect, it} from "vitest";
import {neighbour, splitTabs} from "./splitView";
import {HOME_KEY, type OpenTab} from "./useTabs";

const tabs = ["a", "b", "c", "d"].map((key) => ({ key }) as OpenTab);
const keys = (side: OpenTab[]) => side.map((tab) => tab.key).join("");

describe("splitTabs", () => {
    it("has every tab in the main area with nothing added", () => {
        const view = splitTabs(tabs, "b", [], { main: "a" });
        expect([keys(view.main), keys(view.split), view.shown]).toEqual(["abcd", "", { main: "b", split: undefined }]);
    });

    it("shows the active tab on its side and the last one on the other", () => {
        const view = splitTabs(tabs, "c", ["d", "c"], { main: "a", split: "d" });
        expect([keys(view.main), keys(view.split), view.shown]).toEqual(["ab", "dc", { main: "a", split: "c" }]);
        expect(splitTabs(tabs, "b", ["d", "c"], { main: "a", split: "d" }).shown).toEqual({ main: "b", split: "d" });
    });

    it("shows another tab, or Home, where the one shown was moved or closed", () => {
        expect(splitTabs(tabs, "a", ["a"], { main: "a" }).shown).toEqual({ main: "d", split: "a" });
        expect(splitTabs(tabs.slice(0, 1), "a", ["a"], { main: "a" }).shown).toEqual({ main: HOME_KEY, split: "a" });
        expect(splitTabs(tabs, "a", ["b", "c"], { main: "a", split: "x" }).shown).toEqual({ main: "a", split: "c" });
    });

    it("keeps Home beside the split view", () => {
        expect(splitTabs(tabs, "b", ["b"], { main: HOME_KEY }).shown).toEqual({ main: HOME_KEY, split: "b" });
        expect(splitTabs(tabs, HOME_KEY, ["b"], { main: "a", split: "b" }).shown).toEqual({ main: HOME_KEY, split: "b" });
    });
});

describe("neighbour", () => {
    it("is the next tab, else the one before", () => {
        expect([neighbour(tabs, "b"), neighbour(tabs, "d"), neighbour(tabs.slice(0, 1), "a"), neighbour(tabs, "x")]).toEqual(["c", "c", undefined, undefined]);
    });
});

import {describe, expect, it} from "vitest";
import {plainText} from "./plainText";

describe("plainText", () => {
    it("leaves text with no HTML as it is, with its own line ends", () => {
        expect(plainText("First line.\nSecond, 1 < 2 & 3")).toBe("First line.\nSecond, 1 < 2 & 3");
        expect(plainText(undefined)).toBe("");
    });

    it("keeps the breaks of HTML and not its line ends", () => {
        expect(plainText("One\r\ntwo.<br>\r\n<br>\r\nThree")).toBe("One two.\n\nThree");
        expect(plainText("Pick:<ul><li>A</li><li>B</li></ul>")).toBe("Pick:\n• A\n• B");
    });

    it("leaves out other tags and reads entities once", () => {
        expect(plainText("<b>Bold</b> <span style='x'>a&nbsp;b</span> &amp;lt;")).toBe("Bold a b &lt;");
    });
});

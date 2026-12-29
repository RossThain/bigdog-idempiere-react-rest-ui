import {describe, expect, it} from "vitest";
import {byteCount, imageSource} from "./binaryContent";

describe("binary content", () => {
    it("counts the bytes", () => {
        expect(byteCount(btoa("a"))).toBe(1);
        expect(byteCount(btoa("ab"))).toBe(2);
        expect(byteCount(btoa("abc"))).toBe(3);
        expect(byteCount("")).toBe(0);
    });

    it("shows only an image", () => {
        expect(imageSource("iVBORw0KGgo=")).toBe("data:image/png;base64,iVBORw0KGgo=");
        expect(imageSource(btoa("plain text"))).toBeUndefined();
        expect(imageSource(undefined)).toBeUndefined();
    });
});

import {describe, expect, it} from "vitest";
import {fromLocalDateTime, parseDate, parseNumber, plainNumber, toLocalDateTime} from "./parseValue";

describe("parseNumber", () => {
    it("reads a number in the language's format", () => {
        expect(parseNumber("1,234.5", "en-GB")).toBe(1234.5);
        expect(parseNumber("1.234,5", "de-DE")).toBe(1234.5);
        expect(parseNumber("-3", "en-GB")).toBe(-3);
    });

    it("is null when emptied and undefined when not a number", () => {
        expect(parseNumber(" ", "en-GB")).toBeNull();
        expect(parseNumber("abc", "en-GB")).toBeUndefined();
        expect(parseNumber("1.2.3", "en-GB")).toBeUndefined();
    });

    it("reads back what is shown to edit, in any language", () => {
        expect(plainNumber(1234.5, "de-DE")).toBe("1234,5");
        for(const locale of ["en-GB", "de-DE", "fr-FR"]) expect(parseNumber(plainNumber(-1234.56, locale), locale)).toBe(-1234.56);
    });
});

it("turns a server date-time into a local input value and back", () => {
    const local = toLocalDateTime("2026-12-07T10:30:00Z");
    expect(local).toMatch(/^2026-12-0\dT\d\d:30$/);
    expect(fromLocalDateTime(local)).toBe("2026-12-07T10:30:00Z");
    expect(fromLocalDateTime("")).toBeNull();
});

describe("parseDate", () => {
    const today = new Date(2026, 11, 16);
    const gb = (text: string) => parseDate(text, "en-GB", today);

    it("reads digits with or without separators, as ZK's date box", () => {
        expect(gb("1212")).toBe("2026-12-12");
        expect(gb("12/12")).toBe("2026-12-12");
        expect(gb("12/12/2025")).toBe("2025-12-12");
        expect(gb("12122025")).toBe("2025-12-12");
        expect(gb("1/2/25")).toBe("2025-02-01");
        expect(gb("3")).toBe("2026-12-03");
    });

    it("follows the language's order", () => {
        expect(parseDate("12/1", "en-US", today)).toBe("2026-12-01");
        expect(parseDate("2025-03-04", "sv-SE", today)).toBe("2025-03-04");
    });

    it("is null when emptied and undefined when not a day", () => {
        expect(gb(" ")).toBeNull();
        expect(gb("31/02")).toBeUndefined();
        expect(gb("abc")).toBeUndefined();
        expect(gb("123456789")).toBeUndefined();
    });
});

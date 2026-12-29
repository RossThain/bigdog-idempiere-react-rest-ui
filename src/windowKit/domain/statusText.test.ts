import {describe, expect, it} from "vitest";
import {notificationText, statusText} from "./statusText";

describe("statusText", () => {
    it("shows a short message whole", () => {
        expect(statusText("Record saved")).toEqual({ shown: "Record saved", shortened: false });
    });

    it("cuts a long message at 80 characters", () => {
        const text = "x".repeat(100);
        expect(statusText(text)).toEqual({ shown: "x".repeat(80), shortened: true });
    });

    it("cuts before a Java exception's trace", () => {
        const text = "Could not complete the order because the period is closed - java.lang.Exception: at org.compiere";
        expect(statusText(text)).toEqual({ shown: "Could not complete the order because the period is closed", shortened: true });
    });
});

describe("notificationText", () => {
    it("shows up to 140 characters whole", () => {
        expect(notificationText("y".repeat(140))).toBe("y".repeat(140));
    });

    it("cuts a longer message at 136 characters and marks it", () => {
        expect(notificationText("y".repeat(200))).toBe("y".repeat(136) + " ...");
    });

    it("cuts before a Java exception's trace", () => {
        expect(notificationText("Period closed" + "z".repeat(130) + " - java.lang.Exception: trace")).toBe("Period closed" + "z".repeat(130));
    });
});

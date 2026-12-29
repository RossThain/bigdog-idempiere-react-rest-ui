import {describe, expect, it} from "vitest";
import {pickLookupInfoWindow} from "./info";

const window = (id: number, client: number, org: number, isDefault: boolean, more: object = {}) =>
    ({ id, AD_Client_ID: { id: client, identifier: "" }, AD_Org_ID: { id: org, identifier: "" }, IsDefault: isDefault, IsValid: true, IsActive: true, ...more });

describe("pickLookupInfoWindow", () => {
    it("takes the default, then the newest, as MInfoWindow.get orders them", () => {
        expect(pickLookupInfoWindow([window(1000015, 0, 0, false), window(200000, 0, 0, true), window(1000029, 0, 0, false)]))
            .toBe(200000);
        expect(pickLookupInfoWindow([window(1000015, 0, 0, false), window(1000029, 0, 0, false)])).toBe(1000029);
    });

    it("puts a client's own before System's, and skips invalid ones", () => {
        expect(pickLookupInfoWindow([window(200000, 0, 0, true), window(1000050, 1000000, 0, false)])).toBe(1000050);
        expect(pickLookupInfoWindow([window(200000, 0, 0, true, { IsValid: false })])).toBeUndefined();
    });

    it("prefers the reference's info window when the role may open it", () => {
        const windows = [window(200000, 0, 0, true), window(1000029, 0, 0, false)];
        expect(pickLookupInfoWindow(windows, 1000029)).toBe(1000029);
        expect(pickLookupInfoWindow(windows, 999)).toBe(200000);
    });
});

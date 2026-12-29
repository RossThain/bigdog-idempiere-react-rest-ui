import {describe, expect, it} from "vitest";
import {permalink, permalinkTarget, withoutPermalink} from "./permalink";

describe("permalink", () => {
    it("reads back the link it makes", () => {
        const link = new URL(permalink("https://erp.example.com/", "C_Order", 1000));
        expect(permalinkTarget(link.search)).toEqual({ tableName: "C_Order", tableId: undefined, recordId: 1000 });
    });

    it("takes a table's id, as ZK does", () => {
        expect(permalinkTarget("?action=x&Action=zoom&AD_Table_ID=259&Record_ID=5")).toEqual({ tableName: undefined, tableId: 259, recordId: 5 });
    });

    it("ignores an address that isn't a link", () => {
        for(const search of ["", "?x=1", "?Action=Zoom", "?Action=Zoom&TableName=C_Order", "?Action=Zoom&TableName=C_Order&Record_ID=a", "?Action=Zoom&Record_ID=5"])
            expect(permalinkTarget(search)).toBeUndefined();
    });

    it("leaves the address's other parameters", () => {
        expect(withoutPermalink("?Action=Zoom&TableName=C_Order&Record_ID=5&x=1")).toBe("?x=1");
        expect(withoutPermalink("?Action=Zoom&TableName=C_Order&Record_ID=5")).toBe("");
    });
});

import {describe, expect, it, vi} from "vitest";
import {salesOrder} from "../../fixtures/windows";
import {addHiddenValues} from "./windowRecords";
import {queryModel} from "./models";

vi.mock("./models", async (original) => ({ ...await original<typeof import("./models")>(), queryModel: vi.fn() }));

describe("addHiddenValues", () => {
    const order = salesOrder().tabs[0];

    it("adds the columns the tab doesn't show, read from /models, keeping what the window sent", async () => {
        vi.mocked(queryModel).mockResolvedValue({
            rowCount: 1, records: [{ id: 7, values: { Processed: true, IsActive: true, DocumentNo: "stale" } }],
        });
        const [record] = await addHiddenValues("token", order, [{ id: 7, values: { DocumentNo: "1000" } }]);
        expect(record.values).toEqual({ Processed: true, IsActive: true, DocumentNo: "1000" });
        const query = vi.mocked(queryModel).mock.calls[0];
        expect(query[1]).toBe("c_order");
        expect(query[2]!.filter).toEqual(["C_Order_ID in (7) and (IsActive eq true or IsActive eq false)"]);
        expect(query[2]!.select).toContain("Processed");
        expect(query[2]!.select).not.toContain("DocumentNo");
    });

    it("returns the records as they were when the read fails", async () => {
        vi.mocked(queryModel).mockRejectedValue(new Error("no access"));
        const records = [{ id: 7, values: { DocumentNo: "1000" } }];
        expect(await addHiddenValues("token", order, records)).toBe(records);
    });
});

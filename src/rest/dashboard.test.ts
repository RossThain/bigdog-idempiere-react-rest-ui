import {describe, expect, it} from "vitest";
import {contentForRole, toGadgets} from "./dashboard";
import type {ModelRecord} from "./types";

const ref = (id: number) => ({ propertyLabel: "", id, identifier: "", "model-name": "" });
const content = (id: number, values: ModelRecord["values"] = {}): ModelRecord =>
    ({ id, values: { AD_Client_ID: ref(0), Name: `C${id}`, IsShowinLogin: true, IsShowInDashboard: true,
        ColumnNo: 0, Line: 0, ...values } });
const access = (contentId: number, roleId?: number, userId?: number): ModelRecord =>
    ({ id: 1, values: { AD_Client_ID: ref(5), PA_DashboardContent_ID: ref(contentId),
        ...(roleId ? { AD_Role_ID: ref(roleId) } : {}), ...(userId ? { AD_User_ID: ref(userId) } : {}) } });
const session = { clientId: 5, roleId: 10, userId: 20 };

describe("dashboard", () => {
    it("gives a role the content no access row names, and what its rows grant", () => {
        const contents = [content(1), content(2), content(3), content(4, { IsShowinLogin: false }),
            content(6, { AD_Client_ID: ref(9) })];
        const rows = [access(2, 10), access(2, 10), access(3, 11), access(1, undefined, 21)];
        expect(contentForRole(contents, rows, session).map((c) => c.id)).toEqual([2, 2]);
        expect(contentForRole(contents, [], session).map((c) => c.id)).toEqual([1, 2, 3]);
    });

    it("lays out the user's preferences, else the content's defaults, by column then line", () => {
        const contents = [content(1, { ColumnNo: 1 }), content(2, { IsShowInDashboard: false, IsCollapsedByDefault: true })];
        const preference = (contentId: number, columnNo: number, line: number): ModelRecord =>
            ({ id: contentId, values: { PA_DashboardContent_ID: ref(contentId), ColumnNo: columnNo, Line: line,
                IsShowInDashboard: true, FlexGrow: 2 } });
        expect(toGadgets(contents, [preference(1, 1, 0), preference(2, 0, 3)], [], session)
            .map((g) => [g.content.id, g.columnNo, g.line, g.flexGrow])).toEqual([[2, 0, 3, 2], [1, 1, 0, 2]]);
        expect(toGadgets(contents, [], [], session).map((g) => [g.content.id, g.showInDashboard, g.collapsedByDefault]))
            .toEqual([[2, false, true], [1, true, false]]);
    });
});

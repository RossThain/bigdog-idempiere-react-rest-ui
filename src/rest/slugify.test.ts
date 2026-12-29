import {expect, it} from "vitest";
import slugify from "./slugify";

it("writes names as the server does", () => {
    expect(slugify("Línea de la Orden")).toBe("linea-de-la-orden");
    expect(slugify("A_B c")).toBe("a_b-c");
    expect(slugify("Contact (User)")).toBe("contact-user");
    expect(slugify("Allocation & Tax - Info")).toBe("allocation-tax-info");
});

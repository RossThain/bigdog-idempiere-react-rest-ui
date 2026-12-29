import {afterEach, describe, expect, it} from "vitest";
import {setMessages, setPluginTranslations, t} from "./translate";

describe("t", () => {
    afterEach(() => {
        setMessages("en_US", {});
        setPluginTranslations({});
    });

    it("keeps the English text where there is no translation", () => {
        expect(t("Close")).toBe("Close");
        expect(t("Delete {0}?", "a.png")).toBe("Delete a.png?");
    });

    it("takes the server's messages, and a plugin's over them for its language", () => {
        setMessages("es_CO", { Close: "Cerrar", Tab: "Pestaña" });
        setPluginTranslations({ es_CO: { Close: "Salir", "Delete {0}?": "¿Eliminar {0}?" }, de_DE: { Tab: "Register" } });
        expect(t("Close")).toBe("Salir");
        expect(t("Tab:")).toBe("Pestaña:");
        expect(t("Delete {0}?", "a.png")).toBe("¿Eliminar a.png?");
    });
});

// The UI's own words in the login language. iDempiere's messages and element names give most of them, read once at
// login (`src/rest/messages.ts`); plugins give the rest, or better ones (`Plugin.translations`). What the
// dictionary names (windows, fields, menus) comes from the server translated already.
// Kept outside React: the language only changes by logging in, which shows everything anew.

export type Translations = Record<string, string>;

const STORAGE_KEY = "idempiere-messages";

interface Stored {
    language: string;
    texts: Translations;
}

const readStored = (): Stored | undefined => {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") ?? undefined;
    } catch {
        return undefined;
    }
}

let current = readStored();
let fromPlugins: Record<string, Translations> = {};

export const setMessages = (language: string, texts: Translations) => {
    current = { language, texts };
    if(typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    if(typeof document !== "undefined") document.documentElement.lang = language.replace("_", "-");
}

export const setPluginTranslations = (translations: Record<string, Translations>) => { fromPlugins = translations; };

const find = (text: string): string | undefined =>
    current && (fromPlugins[current.language]?.[text] ?? current.texts[text]);

// An English text in the login language, itself where there is none. `{0}`, `{1}`... in it take the values.
// Call it while rendering or handling an event, never for a constant of a module, which is made before login.
export const t = (text: string, ...values: (string | number | undefined)[]): string => {
    const found = find(text) ?? (text.endsWith(":") && find(text.slice(0, -1)) ? find(text.slice(0, -1)) + ":" : text);
    return values.length === 0 ? found : found.replace(/\{(\d)\}/g, (_, index) => String(values[Number(index)] ?? ""));
}

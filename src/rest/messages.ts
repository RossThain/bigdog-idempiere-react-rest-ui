import type {Translations} from "../registry/translate";
import {queryAllModels} from "./models";
import {ELEMENT_KEYS, MESSAGE_KEYS} from "./messageKeys";

// Names asked for in one request, so its address stays short.
const TOGETHER = 60;

const quoted = (name: string) => `'${name}'`;

const read = async (authToken: string, table: string, key: string, text: string, names: string[]): Promise<Map<string, string>> => {
    const parts: string[][] = [];
    for(let start = 0; start < names.length; start += TOGETHER) parts.push(names.slice(start, start + TOGETHER));
    const pages = await Promise.all(parts.map((part) => queryAllModels(authToken, table, { select: [key, text], orderBy: [key],
        filter: [`${key} in (${part.map(quoted).join(",")})`] })));
    // A message may mark its shortcut with "&", which isn't shown.
    return new Map(pages.flat().map(({ values }) => [String(values[key]), String(values[text] ?? "").replace("&", "").trim()]));
}

// The UI's own words in the session's language, by their English text. The server gives messages and elements
// translated in a session of another language.
export const getTranslations = async (authToken: string): Promise<Translations> => {
    const [ messages, elements ] = await Promise.all([
        read(authToken, "ad_message", "Value", "MsgText", [...new Set(Object.values(MESSAGE_KEYS))]),
        read(authToken, "ad_element", "ColumnName", "Name", [...new Set(Object.values(ELEMENT_KEYS))]),
    ]);
    const found: Translations = {};
    for(const [ keys, texts ] of [[ELEMENT_KEYS, elements], [MESSAGE_KEYS, messages]] as const) {
        for(const [ english, key ] of Object.entries(keys)) {
            const text = texts.get(key);
            if(text) found[english] = text;
        }
    }
    return found;
}

export interface LoginLanguage {
    // AD_Language.AD_Language, "es_CO".
    code: string;
    name: string;
}

// The languages a user may log in with (AD_Language.IsLoginLocale). Only a session may read them.
export const getLoginLanguages = async (authToken: string): Promise<LoginLanguage[]> => {
    const records = await queryAllModels(authToken, "ad_language", { select: ["AD_Language", "Name", "PrintName"], orderBy: ["Name"],
        filter: ["IsLoginLocale eq true"] });
    return records.map(({ values }) => ({ code: String(values.AD_Language), name: String(values.PrintName ?? values.Name) }));
}

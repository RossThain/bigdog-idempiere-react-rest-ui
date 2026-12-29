import type {ComponentOverrides} from "./ComponentRegistry";
import type {Openers} from "./openers";
import type {FieldEditorResolver} from "./fieldEditors";
import type {Forms} from "./forms";
import type {Gadgets} from "./gadgets";
import type {Translations} from "./translate";
import type {Theme} from "../theme/tokens";

// Everything a plugin can add or replace, in one place. An app gives its plugins to `App` in
// order. Any entry may be `lazy(() => import(...))`: it loads the first time it shows.
export interface Plugin {
    // For messages, so a broken plugin can be found.
    name: string;
    // Replace a registered component by its key (`IButton.key`). A replacement can wrap the
    // default, `IButton.Default`.
    components?: ComponentOverrides;
    // Add or replace what opens a menu entry, by its action (`MENU_ACTION`).
    openers?: Openers;
    // Choose a field's editor before the default choice by display type.
    fieldEditors?: FieldEditorResolver[];
    // Add a form, by its AD_Form.ClassName.
    forms?: Forms;
    // Add a dashboard gadget, by its PA_DashboardContent.ZulFilePath.
    gadgets?: Gadgets;
    // Change the theme where the server's ZK_THEME (AD_SysConfig, also a client's own) has this name.
    themes?: Themes;
    // The UI's own English words in a login language ("es_CO"), over iDempiere's messages for them.
    translations?: Record<string, Translations>;
}

export type Themes = Record<string, Partial<Theme>>;

export interface Registry {
    components: ComponentOverrides;
    openers: Openers;
    fieldEditors: FieldEditorResolver[];
    forms: Forms;
    gadgets: Gadgets;
    themes: Themes;
    translations: Record<string, Translations>;
}

// One registry from the plugins in order. Where two plugins give the same thing, the later one
// wins: for a component key, opener action, form class name, gadget zul file, theme value or translated text, and for a field, whose editor
// resolvers are asked last plugin first.
// `base` is the UI's own defaults, which every plugin comes after.
export const mergePlugins = (plugins: readonly Plugin[], base: Partial<Registry> = {}): Registry => {
    const registry: Registry = {
        components: { ...base.components },
        openers: { ...base.openers },
        fieldEditors: [ ...(base.fieldEditors ?? []) ],
        forms: { ...base.forms },
        gadgets: { ...base.gadgets },
        themes: { ...base.themes },
        translations: { ...base.translations },
    };
    for(const plugin of plugins) {
        Object.assign(registry.components, plugin.components);
        Object.assign(registry.openers, plugin.openers);
        Object.assign(registry.forms, plugin.forms);
        Object.assign(registry.gadgets, plugin.gadgets);
        for(const [ name, theme ] of Object.entries(plugin.themes ?? {})) registry.themes[name] = { ...registry.themes[name], ...theme };
        for(const [ language, texts ] of Object.entries(plugin.translations ?? {}))
            registry.translations[language] = { ...registry.translations[language], ...texts };
        // Asked before the earlier plugins', so here too the later plugin wins.
        registry.fieldEditors = [ ...(plugin.fieldEditors ?? []), ...registry.fieldEditors ];
    }
    return registry;
}

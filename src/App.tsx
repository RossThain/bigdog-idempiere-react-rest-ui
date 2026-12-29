import {useMemo, useState} from "react";
import LoginPage from "./auth/screen/loginPage/LoginPage";
import LoggedIn from "./LoggedIn";
import {CTX} from "./env/context";
import {useContextValue, useLoggedIn} from "./env/useEnv";
import {setPluginTranslations} from "./registry/translate";
import RegistryProvider from "./registry/RegistryProvider";
import type {Openers} from "./registry/openers";
import {mergePlugins, type Plugin} from "./registry/plugin";
import ThemeProvider from "./theme/ThemeProvider";
import {defaultTheme} from "./theme/default";
import {defaultTouchTheme} from "./theme/touch";
import {MEDIA, useMediaQuery} from "./theme/media";
import type {Theme} from "./theme/tokens";
import type {Brand} from "./theme/brand";
import {setUpRest} from "./rest/setup";
import {MENU_ACTION} from "./rest/types";
import WindowPage from "./adWindow/screen/windowPage/WindowPage";
import ProcessPage from "./process/screen/processPage/ProcessPage";
import QuickEntryDialog from "./adWindow/component/quickEntryDialog/QuickEntryDialog";
import {QuickEntryContext} from "./registry/quickEntry";
import InfoPage from "./info/screen/infoPage/InfoPage";
import FormPage from "./form/screen/formPage/FormPage";
import type {Gadgets} from "./registry/gadgets";
import FavouritesPanel from "./menu/component/favouritesPanel/FavouritesPanel";
import ViewsGadget from "./info/component/viewsGadget/ViewsGadget";
import RecentItemsGadget from "./adWindow/component/recentItemsGadget/RecentItemsGadget";
import RunningJobsGadget from "./process/component/runningJobsGadget/RunningJobsGadget";

// What opens each kind of menu entry unless the app's own openers replace it.
const DEFAULT_OPENERS: Openers = {
    [MENU_ACTION.window]: WindowPage,
    [MENU_ACTION.process]: ProcessPage,
    [MENU_ACTION.report]: ProcessPage,
    [MENU_ACTION.info]: InfoPage,
    [MENU_ACTION.form]: FormPage,
};

// The dashboard gadgets this UI has a screen for, by the zul file ZK shows them with. ZK's
// Activities (/zul/docstatus.zul) counts records by SQL, which REST can't run, so it has none.
const DEFAULT_GADGETS: Gadgets = {
    "/zul/favourites.zul": FavouritesPanel,
    "/zul/recentItems.zul": RecentItemsGadget,
    "/zul/views.zul": ViewsGadget,
    "/zul/runningJobs.zul": RunningJobsGadget,
};

const NO_PLUGINS: Plugin[] = [];

// Everything an app using this UI can change, given once at the root. Build the plugin list
// once, outside any component: a new one on every render re-renders the whole app.
export interface AppProps {
    // Where REST calls go: the iDempiere server's origin.
    hostUrl: string;
    theme?: Theme;
    // Over the theme while the screen is used mainly with a finger.
    touchTheme?: Partial<Theme>;
    brand?: Brand;
    // Components, openers, field editors, forms and gadgets the app adds or replaces, in order: where two
    // give the same thing the later wins. The app's own changes are a plugin too.
    plugins?: readonly Plugin[];
}

// The whole UI: the login screen, then the logged-in shell. Reads no build-time settings: all of
// it comes in through these props, so an app can render it with its own.
const App = ({ hostUrl, theme = defaultTheme, touchTheme = defaultTouchTheme, brand, plugins = NO_PLUGINS }: AppProps) => {
    // The REST client is set up before any child renders, as children call it in their first effects.
    useState(() => setUpRest(hostUrl));
    const registry = useMemo(() => mergePlugins(plugins, { openers: DEFAULT_OPENERS, gadgets: DEFAULT_GADGETS }), [plugins]);
    useMemo(() => setPluginTranslations(registry.translations), [registry]);
    const loggedIn = useLoggedIn();
    const serverTheme = registry.themes[String(useContextValue(CTX.theme) ?? "")];
    const touch = useMediaQuery(MEDIA.touch);
    const shownTheme = useMemo(() => ({ ...theme, ...serverTheme, ...(touch && touchTheme) }), [theme, serverTheme, touchTheme, touch]);
    return (
        <ThemeProvider theme={shownTheme} brand={brand}>
            <RegistryProvider registry={registry}>
                <QuickEntryContext.Provider value={QuickEntryDialog}>
                    {loggedIn ? <LoggedIn /> : <LoginPage />}
                </QuickEntryContext.Provider>
            </RegistryProvider>
        </ThemeProvider>
    );
}

export default App;

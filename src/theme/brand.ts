import {createContext, useContext} from "react";
import idempiereLogo from "./idempiere-logo.png";
import idempiereHeaderLogo from "./idempiere-header-logo.png";

/** What iDempiere shows on its login: the heading (message `LoginHeader`), the logo (system
 *  config `ZK_LOGO_LARGE`), the header's logo (`ZK_LOGO_SMALL`) and where Help goes (system config `LOGIN_HELP_URL`, `{lang}` replaced by
 *  the language). Not fetched yet: they can't be read over REST before login. */
export interface Brand {
    loginHeader?: string;
    logo?: string;
    smallLogo?: string;
    loginHelpUrl?: string;
}

// Until the server's own values are fetched: iDempiere's, not any client's.
// The logo is iDempiere's mark, from https://docs.idempiere.org/img/logo.png; the small logo is the
// iceblue_c theme's `images/header-logo.png`.
export const defaultBrand: Brand = { loginHeader: "Welcome to iDempiere", logo: idempiereLogo,
    smallLogo: idempiereHeaderLogo,
    loginHelpUrl: "https://wiki.idempiere.org/{lang}/Login_Help" };

export const BrandContext = createContext<Brand>(defaultBrand);

export const useBrand = () => useContext(BrandContext);

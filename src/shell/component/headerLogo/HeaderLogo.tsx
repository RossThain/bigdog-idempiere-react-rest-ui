import type {ComponentProps} from "react";
import {useBrand} from "../../../theme/brand";
import useHeaderLogo from "../../domain/useHeaderLogo";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "headerLogo" as const;

export interface HeaderLogoProps extends ComponentProps<"img"> {}

// The small logo at the header's left: the one ZK shows (system config `ZK_LOGO_SMALL`), else the
// brand's. Nothing while it is read.
const DefaultHeaderLogo = ({ className, ...rest }: HeaderLogoProps) => {
    const { smallLogo } = useBrand();
    const serverLogo = useHeaderLogo();
    if(serverLogo === undefined) return null;
    const src = serverLogo ?? smallLogo;
    if(!src) return null;
    return <img alt="" {...rest} src={src} className={"headerLogo" + (className ? " " + className : "")} />;
}

const HeaderLogo = (props: HeaderLogoProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultHeaderLogo}
        props={props}
    />
}

HeaderLogo.key = KEY;
HeaderLogo.Default = DefaultHeaderLogo;

export default HeaderLogo;

import './loginLogo.css'
import type {ComponentProps} from "react";
import {useBrand} from "../../../theme/brand";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "loginLogo" as const;

// The product logo under the heading. Shows nothing until the brand has a logo.
export interface LoginLogoProps extends ComponentProps<"img"> {}

const DefaultLoginLogo = ({ className, ...rest }: LoginLogoProps) => {
    const brand = useBrand();
    if(!brand.logo) return null;
    return <img alt="" {...rest} className={"loginLogo" + (className ? " " + className : "")} src={brand.logo} />;
}

const LoginLogo = (props: LoginLogoProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLoginLogo}
        props={props}
    />
}

LoginLogo.key = KEY;
LoginLogo.Default = DefaultLoginLogo;

export default LoginLogo;

import './windowLoading.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "windowLoading" as const;

export interface WindowLoadingProps extends ComponentProps<"p"> {}

// What a window shows while its definition loads.
const DefaultWindowLoading = ({ className, children = "Loading…", ...rest }: WindowLoadingProps) =>
    <p role="status" {...rest} className={"windowLoading" + (className ? " " + className : "")}>{children}</p>;

const WindowLoading = (props: WindowLoadingProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultWindowLoading}
        props={props}
    />
}

WindowLoading.key = KEY;
WindowLoading.Default = DefaultWindowLoading;

export default WindowLoading;

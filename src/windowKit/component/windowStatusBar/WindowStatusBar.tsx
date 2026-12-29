import './windowStatusBar.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "windowStatusBar" as const;

export interface WindowStatusBarProps extends ComponentProps<"div"> {}

// The bar under a window's records, holding its paging.
const DefaultWindowStatusBar = ({ className, ...rest }: WindowStatusBarProps) =>
    <div {...rest} className={"windowStatusBar" + (className ? " " + className : "")} />;

const WindowStatusBar = (props: WindowStatusBarProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultWindowStatusBar}
        props={props}
    />
}

WindowStatusBar.key = KEY;
WindowStatusBar.Default = DefaultWindowStatusBar;

export default WindowStatusBar;

import './infoStatusBar.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "infoStatusBar" as const;

export interface InfoStatusBarProps extends ComponentProps<"div"> {
    // Rows ticked, where several can be chosen.
    selectedCount: number;
    // Rows the last search found: undefined while not known ("?", as ZK shows a count it hasn't got).
    rowCount?: number;
}

// The line at the bottom of an info window after a search, as ZK's StatusBarPanel: the rows selected
// on the left (message IWStatusSelected), the rows found and a hint in the middle
// (SearchRows_EnterQuery), the rows found again on the right.
const DefaultInfoStatusBar = ({ className, selectedCount, rowCount, ...rest }: InfoStatusBarProps) => {
    const found = rowCount === undefined ? "?" : String(rowCount);
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            <span className="infoStatusBar-selected">{t("Selected {0} rows", selectedCount)}</span>
            <span className="infoStatusBar-line">{found} {t("Rows found - Enter query criteria (optionally with %)")}</span>
            <span className="infoStatusBar-count">{found}</span>
        </div>
    )
}

const InfoStatusBar = (props: InfoStatusBarProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultInfoStatusBar}
        props={props}
    />
}

InfoStatusBar.key = KEY;
InfoStatusBar.Default = DefaultInfoStatusBar;

export default InfoStatusBar;

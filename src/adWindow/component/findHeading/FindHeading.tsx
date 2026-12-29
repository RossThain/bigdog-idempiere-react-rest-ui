import './findHeading.css'
import type {ComponentProps} from "react";
import ITabList from "../../../components/tab/ITabList";
import ITab from "../../../components/tab/ITab";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "findHeading" as const;

// The Find window's two tabs, as ZK's.
export type FindTab = "lookup" | "advanced";

export interface FindHeadingProps extends ComponentProps<"div"> {
    selected: FindTab;
    onTabSelect: (tab: FindTab) => void;
}

// The heading of the find panel, as ZK's: its Lookup Record and Advanced tabs.
const DefaultFindHeading = ({ className, selected, onTabSelect, ...rest }: FindHeadingProps) =>
    <ITabList {...rest} className={"findHeading" + (className ? " " + className : "")}>
        <ITab selected={selected === "lookup"} onTabSelect={() => onTabSelect("lookup")}>{t("Lookup Record")}</ITab>
        <ITab selected={selected === "advanced"} onTabSelect={() => onTabSelect("advanced")}>{t("Advanced")}</ITab>
    </ITabList>;

const FindHeading = (props: FindHeadingProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFindHeading}
        props={props}
    />
}

FindHeading.key = KEY;
FindHeading.Default = DefaultFindHeading;

export default FindHeading;

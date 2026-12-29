import './sidePanel.css'
import type {ComponentProps} from "react";
import useDashboard, {useLoadDashboard} from "../../domain/useDashboard";
import {sideGadgets} from "../../domain/dashboardLayout";
import GadgetPanel from "../gadgetPanel/GadgetPanel";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "sidePanel" as const;

export interface SidePanelProps extends ComponentProps<"div"> {}

// ZK's west panel: the dashboard's gadgets that aren't on the home page (IsShowInDashboard N),
// one under the other.
const DefaultSidePanel = ({ className, ...rest }: SidePanelProps) => {
    useLoadDashboard();
    const dashboard = useDashboard((state) => state.dashboard);
    const gadgets = dashboard ? sideGadgets(dashboard.gadgets) : [];
    return (
        <div {...rest} className={KEY + (className ? " " + className : "")}>
            {gadgets.map((gadget, i) => <GadgetPanel key={`${gadget.content.id}:${i}`} gadget={gadget} />)}
        </div>
    )
}

const SidePanel = (props: SidePanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultSidePanel}
        props={props}
    />
}

SidePanel.key = KEY;
SidePanel.Default = DefaultSidePanel;

export default SidePanel;

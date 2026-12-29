import './homePage.css'
import {type ComponentProps, useState} from "react";
import useDashboard, {useLoadDashboard} from "../../domain/useDashboard";
import {homeGroups} from "../../domain/dashboardLayout";
import GadgetPanel from "../../component/gadgetPanel/GadgetPanel";
import IErrorMessage from "../../../components/errorMessage/IErrorMessage";
import WindowLoading from "../../../windowKit/component/windowLoading/WindowLoading";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "homePage" as const;

export interface HomePageProps extends ComponentProps<"div"> {}

// ZK's Home tab: the dashboard's gadgets, in rows or columns as DASHBOARD_LAYOUT_ORIENTATION says,
// each row's gadgets sharing its width by their FlexGrow. A maximised gadget shows alone.
const DefaultHomePage = ({ className, ...rest }: HomePageProps) => {
    useLoadDashboard();
    const dashboard = useDashboard((state) => state.dashboard);
    const error = useDashboard((state) => state.error);
    // The maximised gadget: its place in the dashboard's list.
    const [ maximized, setMaximized ] = useState<number>();
    const appliedClass = KEY + (className ? " " + className : "");

    if(error) return <div {...rest} className={appliedClass}><IErrorMessage>{error}</IErrorMessage></div>;
    if(!dashboard) return <div {...rest} className={appliedClass}><WindowLoading /></div>;
    const shown = maximized !== undefined ? dashboard.gadgets[maximized] : undefined;
    if(shown) return <div {...rest} className={appliedClass}>
        <GadgetPanel gadget={shown} maximized onMaximize={() => setMaximized(undefined)} />
    </div>;
    const groups = homeGroups(dashboard.gadgets, dashboard.layout);
    return (
        <div {...rest} className={appliedClass}>
            {groups.length === 0 && <p className="homePage-message">{t("This role has no dashboard gadgets.")}</p>}
            <div className={"homePage-groups " + dashboard.layout}>
                {groups.map((group) =>
                    <div key={group.map((gadget) => gadget.content.id).join()} className="homePage-group">
                        {group.map((gadget, i) =>
                            <GadgetPanel key={`${gadget.content.id}:${i}`} gadget={gadget}
                                         onMaximize={() => setMaximized(dashboard.gadgets.indexOf(gadget))}
                                         style={dashboard.layout === "rows" ? { flex: `${gadget.flexGrow} 1 0` } : undefined} />)}
                    </div>)}
            </div>
        </div>
    )
}

const HomePage = (props: HomePageProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultHomePage}
        props={props}
    />
}

HomePage.key = KEY;
HomePage.Default = DefaultHomePage;

export default HomePage;

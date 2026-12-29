import './helpDialog.css'
import {useId, type MouseEvent} from "react";
import IOverlay from "../../../components/overlay/IOverlay";
import IDialog from "../../../components/dialog/IDialog";
import IDialogHeading from "../../../components/dialog/IDialogHeading";
import IDialogHeadingButton from "../../../components/dialog/IDialogHeadingButton";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import type {WindowDefinition} from "../../../rest/types";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "helpDialog" as const;

export interface HelpDialogProps {
    window: WindowDefinition;
    onClose: () => void;
}

// ZK's toolbar Help (HelpWindow): the window's name, description and help; its tabs listed on the
// left; on the right each tab's description and help, its displayed fields as links, and each
// field's description and help. ".." goes up a level, as ZK's.
const DefaultHelpDialog = ({ window, onClose }: HelpDialogProps) => {
    const prefix = useId();
    const tabAnchor = (tab: number) => `${prefix}tab${tab}`;
    const fieldAnchor = (tab: number, field: number) => `${prefix}field${tab}-${field}`;
    // Scrolls to the anchor within the dialog, leaving the page's address alone.
    const goTo = (id: string) => (event: MouseEvent) => {
        event.preventDefault();
        document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    const up = (id: string) => <a href={"#" + id} className={KEY + "-up"} title={t("Up one level")} onClick={goTo(id)}>..</a>;
    const top = prefix + "top";

    return (
        <IOverlay>
            <IDialog fillsPhone role="dialog" aria-label={t("Help")} className={KEY}>
                <IDialogHeading tools={<IDialogHeadingButton title={t("Close")} onClick={onClose}>
                    <IIcon glyph={GLYPH.times} />
                </IDialogHeadingButton>}>{t("Help")}</IDialogHeading>
                <div className={KEY + "-body"}>
                    <div className={KEY + "-header"}>
                        <h3 id={top} className={KEY + "-title"}>{t("Window:")} {window.name}</h3>
                        {window.description && <p>{window.description}</p>}
                        {window.help && <p className={KEY + "-help"}>{window.help}</p>}
                        <h4 className={KEY + "-tabsHeading"}>{t("Tabs")}</h4>
                    </div>
                    <div className={KEY + "-content"}>
                        <ul className={KEY + "-tabList"}>
                            {window.tabs.map((tab, index) =>
                                <li key={tab.id}><a href={"#" + tabAnchor(index)} onClick={goTo(tabAnchor(index))}>{tab.name}</a></li>)}
                        </ul>
                        <div className={KEY + "-tabs"}>
                            {window.tabs.map((tab, tabIndex) => {
                                const fields = tab.fields
                                    .map((field, index) => ({ field, index }))
                                    .filter(({ field }) => field.displayed && field.name);
                                return <section key={tab.id} className={KEY + "-tab"}>
                                    <div id={tabAnchor(tabIndex)} className={KEY + "-tabHeader"}>
                                        <h3 className={KEY + "-tabName"}>{t("Tab:")} {tab.name} {up(top)}</h3>
                                        {tab.description && <h5 className={KEY + "-tabDescription"}>{tab.description}</h5>}
                                    </div>
                                    {tab.help && <p className={KEY + "-help " + KEY + "-tabHelp"}>{tab.help}</p>}
                                    <div className={KEY + "-fields"}>
                                        <h4>{t("Fields")}</h4>
                                        <p className={KEY + "-fieldLinks"}>
                                            {fields.map(({ field, index }) =>
                                                <a key={field.id} href={"#" + fieldAnchor(tabIndex, index)}
                                                   onClick={goTo(fieldAnchor(tabIndex, index))}>{field.name}</a>)}
                                        </p>
                                    </div>
                                    {fields.map(({ field, index }) =>
                                        <div key={field.id} id={fieldAnchor(tabIndex, index)} className={KEY + "-field"}>
                                            <h4 className={KEY + "-fieldName"}>{t("Field:")} {field.name} {up(tabAnchor(tabIndex))}</h4>
                                            {field.description && <p>{field.description}</p>}
                                            {field.help && <p className={KEY + "-help"}>{field.help}</p>}
                                        </div>)}
                                </section>;
                            })}
                        </div>
                    </div>
                </div>
            </IDialog>
        </IOverlay>
    );
}

const HelpDialog = (props: HelpDialogProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultHelpDialog}
        props={props}
    />
}

HelpDialog.key = KEY;
HelpDialog.Default = DefaultHelpDialog;

export default HelpDialog;

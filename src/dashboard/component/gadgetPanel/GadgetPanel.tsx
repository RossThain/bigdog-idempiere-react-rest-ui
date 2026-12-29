import './gadgetPanel.css'
import {type ComponentProps, createElement, Suspense, useState} from "react";
import type {DashboardGadget} from "../../../rest/types";
import {useGadgetComponent} from "../../../registry/gadgets";
import IFoldPanel from "../../../components/panel/IFoldPanel";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "gadgetPanel" as const;

export interface GadgetPanelProps extends Omit<ComponentProps<"section">, "title"> {
    gadget: DashboardGadget;
    // Shown alone over the whole dashboard.
    maximized?: boolean;
    // Given where the gadget can be maximised: maximises it, or restores it when it is.
    onMaximize?: () => void;
}

// One dashboard gadget in its panel, as ZK's `DashboardController.newGadgetPanel`: the content's
// name, a help button when it has a description or help, and on the right a button to fold it
// when it is collapsible (folded at first when the preference says so) and one to maximise it.
// Inside, the gadget registered for its zul file. ZK's dragging isn't here.
const DefaultGadgetPanel = ({ className, gadget, maximized, onMaximize, ...rest }: GadgetPanelProps) => {
    const { content } = gadget;
    const [ helpShown, setHelpShown ] = useState(false);
    const registered = useGadgetComponent(content.zulFilePath);
    const help = [content.description, content.help].filter(Boolean).join("\n\n");

    return (
        <IFoldPanel {...rest} title={content.name} foldable={content.collapsible} startsFolded={gadget.collapsedByDefault} keepOpen={maximized}
                    className={KEY + (maximized ? " maximized" : "") + (className ? " " + className : "")}
                    besideTitle={help && <>
                        <button type="button" className="iFoldPanel-tool gadgetPanel-helpButton" aria-label={t("Help")} aria-expanded={helpShown}
                                onClick={() => setHelpShown(!helpShown)}><IIcon glyph={GLYPH.help} /></button>
                        {helpShown && <div className="gadgetPanel-help" role="note">{help}</div>}
                    </>}
                    tools={onMaximize && <button type="button" className="iFoldPanel-tool" aria-label={maximized ? t("Restore") : t("Maximise")} onClick={onMaximize}>
                        <IIcon glyph={maximized ? GLYPH.compress : GLYPH.expand} />
                    </button>}>
            {registered
                // A plugin's gadget may be lazy: it loads the first time it shows.
                ? <Suspense fallback={null}>{createElement(registered, { content })}</Suspense>
                : <p className="gadgetPanel-message">
                    {t("This gadget ({0}) has no screen in this app yet.", content.zulFilePath ?? "-")}
                </p>}
        </IFoldPanel>
    )
}

const GadgetPanel = (props: GadgetPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultGadgetPanel}
        props={props}
    />
}

GadgetPanel.key = KEY;
GadgetPanel.Default = DefaultGadgetPanel;

export default GadgetPanel;

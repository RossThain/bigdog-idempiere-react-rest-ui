import './iFoldPanel.css'
import {useState, type ComponentProps, type ReactNode} from "react";
import IIcon from "../icon/IIcon";
import {GLYPH} from "../icon/glyphs";
import ComponentRenderer from "../../registry/ComponentRenderer";
import {t} from "../../registry/translate";

const KEY = "iFoldPanel" as const;

export interface IFoldPanelProps extends Omit<ComponentProps<"section">, "title"> {
    title: string;
    // It has a button that folds it to its caption.
    foldable?: boolean;
    startsFolded?: boolean;
    // Shown whole, with no button to fold it.
    keepOpen?: boolean;
    // Beside the title, and at the caption's right after the fold button.
    besideTitle?: ReactNode;
    tools?: ReactNode;
}

// A panel under a caption that folds it, as ZK's dashboard panels.
const DefaultIFoldPanel = ({ className, title, foldable, startsFolded, keepOpen, besideTitle, tools, children, ...rest }: IFoldPanelProps) => {
    const [ open, setOpen ] = useState(!foldable || !startsFolded);
    const shown = open || keepOpen;
    return (
        <section {...rest} aria-label={title} className={KEY + (shown ? "" : " closed") + (className ? " " + className : "")}>
            <div className={KEY + "-caption"}>
                <span className={KEY + "-title"}>{title}</span>
                {besideTitle}
                <span className={KEY + "-tools"}>
                    {foldable && !keepOpen && <button type="button" className={KEY + "-tool"}
                        aria-expanded={open} aria-label={open ? t("Fold") : t("Unfold")} onClick={() => setOpen(!open)}>
                        <IIcon glyph={open ? GLYPH.angleUp : GLYPH.angleDown} />
                    </button>}
                    {tools}
                </span>
            </div>
            {shown && <div className={KEY + "-body"}>{children}</div>}
        </section>
    );
}

const IFoldPanel = (props: IFoldPanelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIFoldPanel}
        props={props}
    />
}

IFoldPanel.key = KEY;
IFoldPanel.Default = DefaultIFoldPanel;

export default IFoldPanel;

import './htmlText.css'
import {useEffect, useRef} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "htmlText" as const;

export interface HtmlTextProps {
    title: string;
    html: string;
}

// A text of the dictionary's that may hold HTML, as high as it is. In a frame that may not run scripts, so
// nothing in it can reach this page; its links open in another browser tab.
const DefaultHtmlText = ({ title, html }: HtmlTextProps) => {
    const frame = useRef<HTMLIFrameElement>(null);
    const watching = useRef<ResizeObserver>(undefined);
    useEffect(() => () => watching.current?.disconnect(), []);
    const onLoad = () => {
        const shown = frame.current;
        const page = shown?.contentDocument;
        if(!shown || !page) return;
        const { color, fontFamily, fontSize } = getComputedStyle(shown);
        Object.assign(page.body.style, { color, fontFamily, fontSize, margin: "0", overflowWrap: "anywhere" });
        watching.current?.disconnect();
        // The root's: a paragraph's margin would stick out of the body's.
        watching.current = new ResizeObserver(() => { shown.style.height = `${page.documentElement.offsetHeight}px`; });
        watching.current.observe(page.documentElement);
    };
    return <iframe ref={frame} className={KEY} title={title} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                   srcDoc={`<!DOCTYPE html><base target="_blank">${html}`} onLoad={onLoad} />;
}

const HtmlText = (props: HtmlTextProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultHtmlText}
        props={props}
    />
}

HtmlText.key = KEY;
HtmlText.Default = DefaultHtmlText;

export default HtmlText;

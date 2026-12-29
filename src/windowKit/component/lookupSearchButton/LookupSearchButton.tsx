import './lookupSearchButton.css'
import type {ComponentProps} from "react";
import IIcon from "../../../components/icon/IIcon";
import {GLYPH, type Glyph} from "../../../components/icon/glyphs";
import ComponentRenderer from "../../../registry/ComponentRenderer";
import {t} from "../../../registry/translate";

const KEY = "lookupSearchButton" as const;

export interface LookupSearchButtonProps extends ComponentProps<"button"> {
    // Its icon; a magnifying glass when not given.
    glyph?: Glyph;
}

// The button at the right end of a search field that opens its info window, or another field's
// that opens its dialog, as ZK's editors.
const DefaultLookupSearchButton = ({ className, type = "button", glyph = GLYPH.search, ...rest }: LookupSearchButtonProps) =>
    <button aria-label={t("Search")} title={t("Search")} tabIndex={-1} {...rest} type={type}
            className={"lookupSearchButton" + (className ? " " + className : "")}>
        <IIcon glyph={glyph} />
    </button>;

const LookupSearchButton = (props: LookupSearchButtonProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultLookupSearchButton}
        props={props}
    />
}

LookupSearchButton.key = KEY;
LookupSearchButton.Default = DefaultLookupSearchButton;

export default LookupSearchButton;

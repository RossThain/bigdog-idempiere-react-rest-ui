import './iIcon.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";
import type {Glyph} from "./glyphs";

const KEY = "iIcon" as const;

// An icon from the icon font: one of GLYPH. Decorative, so hidden from screen readers.
export interface IIconProps extends ComponentProps<"i"> {
    glyph: Glyph;
}

const DefaultIIcon = ({ className, glyph, ...rest }: IIconProps) => {
    const appliedClass = KEY + (glyph.solid ? " solid" : "") + (className ? " " + className : "");
    return <i aria-hidden="true" {...rest} className={appliedClass}>{glyph.code}</i>
}

const IIcon = (props: IIconProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIIcon}
        props={props}
    />
}

IIcon.key = KEY;
IIcon.Default = DefaultIIcon;

export default IIcon;

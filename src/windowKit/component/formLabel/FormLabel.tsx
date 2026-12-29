import './formLabel.css'
import type {ComponentProps, MouseEvent} from "react";
import type {FieldDefinition} from "../../../rest/types";
import type {IContextMenuPoint} from "../../../components/contextMenu/IContextMenu";
import {MEDIA, useMediaQuery} from "../../../theme/media";
import useMenuEvent from "../../domain/useMenuEvent";
import {t} from "../../../registry/translate";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "formLabel" as const;

export interface FormLabelProps extends ComponentProps<"div"> {
    field: FieldDefinition;
    mandatory?: boolean;
    // A mandatory field still empty: the label turns red, as ZK's.
    missing?: boolean;
    // Opens the record the field's value is: the label is then a link, as ZK's zoomable label.
    onZoom?: () => void;
    // Opens the field's menu, from a right click, or a tap with a finger, in place of the zoom, which it has too.
    onMenu?: (at: IContextMenuPoint) => void;
}

// A field's name beside its value, right-aligned as ZK's; a mandatory field is marked.
const DefaultFormLabel = ({ className, field, mandatory, missing, onZoom, onMenu, ...rest }: FormLabelProps) => {
    const touch = useMediaQuery(MEDIA.touch);
    const onContextMenu = useMenuEvent(onMenu);
    const openMenu = (event: MouseEvent<HTMLElement>) => {
        const { left, bottom } = event.currentTarget.getBoundingClientRect();
        onMenu?.({ x: left, y: bottom });
    };
    return <div onContextMenu={onContextMenu} {...rest} className={"formLabel" + (mandatory ? " mandatory" : "") + (missing ? " missing" : "") + (className ? " " + className : "")}
         title={field.description}>
        {onZoom || (touch && onMenu)
            ? <button type="button" className={onZoom ? "formLabel-zoom" : "formLabel-menu"} onClick={touch && onMenu ? openMenu : onZoom}>{t(field.name)}</button>
            : t(field.name)}
    </div>;
}

const FormLabel = (props: FormLabelProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFormLabel}
        props={props}
    />
}

FormLabel.key = KEY;
FormLabel.Default = DefaultFormLabel;

export default FormLabel;

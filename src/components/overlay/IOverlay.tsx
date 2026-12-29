import './iOverlay.css'
import {useEffect, useState, type ComponentProps, type MouseEvent} from "react";
import {createPortal} from "react-dom";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iOverlay" as const;

export interface IOverlayProps extends ComponentProps<"div"> {
    onOverlayClick?: (e: MouseEvent<HTMLDivElement>) => void;
}

const DefaultIOverlay = ({ className, onOverlayClick, onClick, children, ...rest }: IOverlayProps) => {
    const appliedClass = KEY + (className ? " " + className : "");
    const [ container ] = useState(() => document.createElement('div'));

    useEffect(() => {
        container.classList.add("overlay");
        document.body.appendChild(container);
        return () => container.remove();
    }, [container]);

    const handleClick = (e: MouseEvent<HTMLDivElement>) => {
        if(onClick) onClick(e);
        if(onOverlayClick) onOverlayClick(e);
    }

    return createPortal(
        <div {...rest} className={appliedClass} onClick={handleClick}>
            {children}
        </div>,
        container,
    );
}

const IOverlay = (props: IOverlayProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultIOverlay}
        props={props}
    />
}

IOverlay.key = KEY;
IOverlay.Default = DefaultIOverlay;

export default IOverlay;

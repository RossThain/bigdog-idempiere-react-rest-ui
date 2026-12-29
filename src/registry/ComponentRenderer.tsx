import {createElement, Suspense, type ComponentType} from "react";
import {useComponent} from "./ComponentContext";
import type {ComponentKey, ComponentRegistry} from "./ComponentRegistry";

interface ComponentRendererProps<K extends ComponentKey> {
    componentKey: K;
    defaultComp: ComponentType<ComponentRegistry[K]>;
    props: ComponentRegistry[K];
}

const ComponentRenderer = <K extends ComponentKey>({ defaultComp, componentKey, props }: ComponentRendererProps<K>) => {
    // The override's props were checked against its key when it was registered. Widening here
    // keeps TypeScript from expanding the union of every component's props.
    const stored: unknown = useComponent(componentKey);
    const ToRender = (stored ?? defaultComp) as ComponentType<object> | undefined;
    if(!ToRender) {
        console.error("No default component found for key", componentKey);
        return null;
    }
    const element = createElement(ToRender, props as object);
    // A plugin's replacement may be lazy: nothing shows until it has loaded.
    return stored ? <Suspense fallback={null}>{element}</Suspense> : element;
}

export default ComponentRenderer;

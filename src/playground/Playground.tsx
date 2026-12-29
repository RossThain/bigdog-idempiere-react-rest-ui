import './playground.css'
import {createElement, useMemo, useState, type ComponentType} from "react";
import ICheckBox from "../components/checkBox/ICheckBox";
import ComponentProvider from "../registry/ComponentProvider";
import type {ComponentKey, ComponentOverrides} from "../registry/ComponentRegistry";
import examples from "./examples";

// The basic components, each alone, and replaced through the registry as a plugin would: the replacement here wraps
// the default in a dashed line.
const Playground = () => {
    const [ replaced, setReplaced ] = useState<ComponentKey[]>([]);
    const overrides = useMemo(() => Object.fromEntries(examples.filter(({ component }) => replaced.includes(component.key))
        .map(({ component }) => [component.key, (props: object) =>
            <span className="playground-replaced">{createElement(component.Default as ComponentType<object>, props)}</span>])) as ComponentOverrides, [replaced]);
    return (
        <div className="playground">
            <nav className="playground-list">
                {examples.map(({ component: { key } }) => <a key={key} href={"#" + key}>{key}</a>)}
            </nav>
            <main className="playground-examples">
                {examples.map(({ component: { key }, Example }) =>
                    <section key={key} id={key} className="playground-example">
                        <h3>{key}</h3>
                        <label><ICheckBox.Default isChecked={replaced.includes(key)}
                                           onCheckChanged={(checked) => setReplaced(checked ? [...replaced, key] : replaced.filter((other) => other !== key))} /> Replace it</label>
                        <ComponentProvider components={overrides}><Example /></ComponentProvider>
                    </section>)}
            </main>
        </div>
    );
}

export default Playground;

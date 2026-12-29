import './menuKindFilterOption.css'
import type {ComponentProps} from "react";
import ICheckBox from "../../../components/checkBox/ICheckBox";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "menuKindFilterOption" as const;

export interface MenuKindFilterOptionProps extends ComponentProps<"label"> {
    checked: boolean;
    onCheckChanged: (checked: boolean) => void;
}

// One option in the menu tree's filter: a check box and what it shows (`children`).
const DefaultMenuKindFilterOption = ({ className, checked, onCheckChanged, children, ...rest }: MenuKindFilterOptionProps) =>
    <label {...rest} className={"menuKindFilterOption" + (className ? " " + className : "")}>
        <ICheckBox isChecked={checked} onCheckChanged={onCheckChanged} />
        {children}
    </label>;

const MenuKindFilterOption = (props: MenuKindFilterOptionProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultMenuKindFilterOption}
        props={props}
    />
}

MenuKindFilterOption.key = KEY;
MenuKindFilterOption.Default = DefaultMenuKindFilterOption;

export default MenuKindFilterOption;

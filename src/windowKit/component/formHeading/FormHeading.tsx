import './formHeading.css'
import type {ComponentProps} from "react";
import ComponentRenderer from "../../../registry/ComponentRenderer";

const KEY = "formHeading" as const;

export interface FormHeadingProps extends ComponentProps<"div"> {}

// A heading inside a record's form, from a field of display type Heading.
const DefaultFormHeading = ({ className, ...rest }: FormHeadingProps) =>
    <div {...rest} className={"formHeading" + (className ? " " + className : "")} />;

const FormHeading = (props: FormHeadingProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultFormHeading}
        props={props}
    />
}

FormHeading.key = KEY;
FormHeading.Default = DefaultFormHeading;

export default FormHeading;

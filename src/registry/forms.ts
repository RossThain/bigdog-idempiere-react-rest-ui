import {createContext, useContext, type ComponentType} from "react";
import type {FormDefinition, MenuNode} from "../rest/types";
import type {OpenerRecord} from "./openers";

// What a form menu entry shows, by its AD_Form.ClassName, as ZK's `IFormFactory` finds a form by
// its class. iDempiere's forms are ZK screens, so each needs a React one registered here; a form
// with none shows a message.
export interface FormProps {
    form: FormDefinition;
    entry: MenuNode;
    // The record it opens for, when a process on a window's button opens it.
    record?: OpenerRecord;
    // Given when it shows over something else: closes it.
    onClose?: () => void;
}

export type Forms = Partial<Record<string, ComponentType<FormProps>>>;

export const FormContext = createContext<Forms>({});

export const useFormComponent = (className?: string) => {
    const forms = useContext(FormContext);
    return className ? forms[className] : undefined;
}

import {queryModel} from "./models";
import {optionalString} from "./raw";
import type {FormDefinition} from "./types";

//   GET /models/ad_form?$filter=AD_Form_ID eq …   the form's name, help and class name
// The REST API has no forms endpoint; a form's own data comes from its own calls.
export const getForm = async (authToken: string, formId: number): Promise<FormDefinition> => {
    const { records } = await queryModel(authToken, "ad_form", {
        select: ["Name", "Description", "Help", "Classname"],
        filter: [`AD_Form_ID eq ${formId}`],
    });
    const values = records[0]?.values;
    if(!values) throw new Error(`Form ${formId} not found`);
    return {
        id: formId,
        name: optionalString(values.Name) ?? "",
        description: optionalString(values.Description),
        help: optionalString(values.Help),
        className: optionalString(values.Classname),
    };
}

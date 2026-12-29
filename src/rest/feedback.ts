import {addAttachmentEntry} from "./attachments";
import {createRecord, queryModel, type ModelValues} from "./models";
import {optionalString} from "./raw";
import {getSysConfigValue} from "./sysConfig";

export interface NewFile {
    name: string;
    base64: string;
}

// Adds a request (R_Request) with these files attached.
export const createRequest = async (authToken: string, values: ModelValues, files: NewFile[]): Promise<void> => {
    const id = await createRecord(authToken, "r_request", values);
    for(const { name, base64 } of files) await addAttachmentEntry(authToken, "r_request", id, name, base64);
}

export interface FeedbackAddresses {
    to: string;
    cc: string;
}

// Who a mail to support goes to, as ZK's: FEEDBACK_EMAIL_TO and _CC, else the system's support address.
export const getFeedbackAddresses = async (authToken: string): Promise<FeedbackAddresses> => {
    const [ to, cc, system ] = await Promise.all([
        getSysConfigValue(authToken, "FEEDBACK_EMAIL_TO").catch(() => undefined),
        getSysConfigValue(authToken, "FEEDBACK_EMAIL_CC").catch(() => undefined),
        queryModel(authToken, "ad_system", { select: ["SupportEMail"] }).catch(() => undefined),
    ]);
    return { to: to || optionalString(system?.records[0]?.values.SupportEMail) || "", cc: cc || "" };
}

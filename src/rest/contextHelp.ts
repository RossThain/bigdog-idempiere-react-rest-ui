import {queryModel, updateRecord} from "./models";
import {lookupId} from "./raw";
import type {HelpTopic} from "../registry/help";

// The help written for a screen (AD_CtxHelp), as `MCtxHelpMsg.get`: the client's own text over System's.

const TABLES: Record<HelpTopic["kind"], [table: string, key: string]> = {
    tab: ["ad_tab", "AD_Tab_ID"], process: ["ad_process", "AD_Process_ID"], form: ["ad_form", "AD_Form_ID"], info: ["ad_infowindow", "AD_InfoWindow_ID"],
};

export interface HelpMessage {
    id: number;
    html: string;
    // The client's own, which it may change.
    own: boolean;
}

// No topic: the Home tab's.
export const getHelpMessage = async (authToken: string, topic: Pick<HelpTopic, "kind" | "id"> | undefined, clientId: number): Promise<HelpMessage | undefined> => {
    let helpId: number | undefined;
    if(topic) {
        const [ table, key ] = TABLES[topic.kind];
        helpId = lookupId((await queryModel(authToken, table, { select: ["AD_CtxHelp_ID"], filter: [`${key} eq ${topic.id}`] })).records[0]?.values.AD_CtxHelp_ID);
    } else helpId = (await queryModel(authToken, "ad_ctxhelp", { select: ["Name"], filter: ["CtxType eq 'H'"], top: 1 })).records[0]?.id;
    if(helpId === undefined) return undefined;
    const { records } = await queryModel(authToken, "ad_ctxhelpmsg", { select: ["MsgText", "AD_Client_ID"], filter: [`AD_CtxHelp_ID eq ${helpId}`],
        orderBy: ["AD_Client_ID desc"], top: 1 });
    const message = records[0];
    return message && { id: message.id, html: String(message.values.MsgText ?? ""), own: lookupId(message.values.AD_Client_ID) === clientId };
}

export const saveHelpMessage = (authToken: string, id: number, html: string): Promise<void> =>
    updateRecord(authToken, "ad_ctxhelpmsg", id, { MsgText: html });

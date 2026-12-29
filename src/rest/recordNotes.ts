import {createRecord, queryModel, updateRecord} from "./models";
import type {RecordValue} from "./types";

// A record's Post-it (AD_PostIt), as ZK's MPostIt finds it by table and record.
export interface PostIt {
    id?: number;
    text: string;
    created?: string;
    updated?: string;
}

const text = (value: RecordValue | undefined) => typeof value === "string" ? value : "";

const recordFilter = (tableId: number, recordId: number) => `AD_Table_ID eq ${tableId} and Record_ID eq ${recordId}`;

export const getPostIt = async (authToken: string, tableId: number, recordId: number): Promise<PostIt> => {
    const { records } = await queryModel(authToken, "ad_postit", {
        select: ["Text", "Created", "Updated"], filter: [recordFilter(tableId, recordId)], top: 1,
    });
    const found = records[0];
    return found ? { id: found.id, text: text(found.values.Text), created: text(found.values.Created) || undefined,
        updated: text(found.values.Updated) || undefined } : { text: "" };
}

export const savePostIt = async (authToken: string, tableId: number, recordId: number, postIt: PostIt): Promise<void> => {
    if(postIt.id !== undefined) await updateRecord(authToken, "ad_postit", postIt.id, { Text: postIt.text });
    else await createRecord(authToken, "ad_postit", { AD_Table_ID: tableId, Record_ID: recordId, Text: postIt.text });
}

// A record's chat (CM_Chat) and its entries (CM_ChatEntry), oldest first, as ZK's WChat shows it.
export interface ChatEntry {
    id: number;
    text: string;
    created: string;
    createdBy: string;
}

export interface Chat {
    id?: number;
    entries: ChatEntry[];
}

const identifier = (value: RecordValue | undefined) =>
    typeof value === "object" && value !== null ? String(value.identifier ?? "") : "";

export const getChat = async (authToken: string, tableId: number, recordId: number): Promise<Chat> => {
    const { records } = await queryModel(authToken, "cm_chat", { select: ["Description"], filter: [recordFilter(tableId, recordId)], top: 1 });
    const chat = records[0];
    if(!chat) return { entries: [] };
    const { records: entries } = await queryModel(authToken, "cm_chatentry", {
        select: ["CharacterData", "Created", "CreatedBy"], filter: [`CM_Chat_ID eq ${chat.id}`], orderBy: ["Created"],
    });
    return { id: chat.id, entries: entries.map((entry) => ({ id: entry.id, text: text(entry.values.CharacterData),
        created: text(entry.values.Created), createdBy: identifier(entry.values.CreatedBy) })) };
}

// Adds an entry, starting the record's chat first if it has none, described as ZK's WChat
// describes it (the record's header).
export const addChatEntry = async (authToken: string, tableId: number, recordId: number, chatId: number | undefined,
                                   description: string, entry: string): Promise<void> => {
    const id = chatId ?? await createRecord(authToken, "cm_chat", {
        AD_Table_ID: tableId, Record_ID: recordId, Description: description, ConfidentialType: "A",
    });
    await createRecord(authToken, "cm_chatentry", { CM_Chat_ID: id, CharacterData: entry, ConfidentialType: "A", ChatEntryType: "N" });
}

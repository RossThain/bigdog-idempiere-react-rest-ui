import {createRecord, queryModel, updateRecord} from "./models";

// An image's file name (AD_Image.Name).
export const getImageName = async (authToken: string, id: number): Promise<string> =>
    String((await queryModel(authToken, "ad_image", { select: ["Name"], filter: [`AD_Image_ID eq ${id}`], top: 1 })).records[0]?.values.Name ?? "");

// Saves an image, a new one with id 0, and gives its id.
export const saveImage = async (authToken: string, id: number, name: string, content: string): Promise<number> => {
    const values = { Name: name, ImageURL: name, BinaryData: content };
    if(id === 0) return createRecord(authToken, "ad_image", values);
    await updateRecord(authToken, "ad_image", id, values);
    return id;
}

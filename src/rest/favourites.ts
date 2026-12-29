import {HttpClient, iRestConfig} from "idempiere-rest-client";
import {createRecord, queryModel} from "./models";
import {lookupId} from "./raw";

// A user's favourite menu entries, as ZK's FavouriteController keeps them: one AD_Tree_Favorite
// per user, an AD_Tree_Favorite_Node per entry. ZK's folders (summary nodes) aren't read.

export interface FavouriteNode {
    nodeId: number;
    menuId: number;
}

export interface Favourites {
    // The user's favourites tree; none until the first favourite is added.
    treeId?: number;
    nodes: FavouriteNode[];
}

const asNumber = (value: unknown) => typeof value === "number" ? value : lookupId(value);

export const getFavourites = async (authToken: string, userId: number): Promise<Favourites> => {
    const trees = await queryModel(authToken, "ad_tree_favorite", { select: ["AD_User_ID"], filter: [`AD_User_ID eq ${userId}`], top: 1 });
    const treeId = trees.records[0]?.id;
    if(treeId === undefined) return { nodes: [] };
    const { records } = await queryModel(authToken, "ad_tree_favorite_node", {
        select: ["AD_Menu_ID", "SeqNo"],
        filter: [`AD_Tree_Favorite_ID eq ${treeId} and IsFavourite eq true and IsSummary eq false and IsActive eq true`],
        orderBy: ["SeqNo", "AD_Tree_Favorite_Node_ID"],
    });
    const nodes = records.flatMap((record) => {
        const menuId = asNumber(record.values.AD_Menu_ID);
        return menuId === undefined ? [] : [{ nodeId: record.id, menuId }];
    });
    return { treeId, nodes };
}

// The user's tree, made as ZK makes it the first time: in the user's own organization.
export const createFavouriteTree = async (authToken: string, userId: number): Promise<number> => {
    const { records } = await queryModel(authToken, "ad_user", { select: ["AD_Org_ID"], filter: [`AD_User_ID eq ${userId}`] });
    const orgId = asNumber(records[0]?.values.AD_Org_ID) ?? 0;
    return createRecord(authToken, "ad_tree_favorite", { AD_User_ID: userId, AD_Org_ID: orgId });
}

// A favourite at the top of the tree, as ZK's star adds one (`MTreeFavoriteNode.create`).
export const addFavourite = async (authToken: string, treeId: number, menuId: number): Promise<number> =>
    createRecord(authToken, "ad_tree_favorite_node", {
        AD_Tree_Favorite_ID: treeId, AD_Menu_ID: menuId, Parent_ID: 0, SeqNo: 0,
        IsSummary: false, IsCollapsible: true, IsFavourite: true,
    });

export const removeFavourite = async (authToken: string, nodeId: number): Promise<void> => {
    await HttpClient.delete(`${iRestConfig.HOST_URL}${iRestConfig.API_BASE}/models/ad_tree_favorite_node/${nodeId}`, {
        headers: { "Accept": "application/json", "Authorization": "Bearer " + authToken },
    });
}

import {createContext} from "react";

// How deep an ITreeItem sits: 0 at the top. Its label is indented by it, so a row's hover and
// selection run the full width of the tree, as in ZK.
export const TreeDepth = createContext(0);

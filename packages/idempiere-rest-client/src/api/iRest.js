import iRestAuth from "./iRestAuth.js";
import iRestBatch, {batchRef} from "./iRestBatch.js";
import iRestModel from "./iRestModel.js";
import iRestProcess from "./iRestProcess.js";
import iRestReference from "./iRestReference.js";
import iRestUpload from "./iRestUpload.js";

// NOTES: -> add in some standard way of formatting responses,
// i.e for models -> resp.models

const iRest = {

    process: (x) => iRestProcess(x),
    model: (x) => iRestModel(x,false),
    modelExpand: (x) => iRestModel(x, true),
    reference: (x) => iRestReference(x),
    upload: (x) => iRestUpload(x),
    batch: () => iRestBatch(),
    batchRef,
    auth: iRestAuth,

}

export default iRest;
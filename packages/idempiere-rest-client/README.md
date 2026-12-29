# idempiere-rest-client

A small builder-style JavaScript client for the [iDempiere](https://www.idempiere.org/) REST API
(`/api/v1`, the [idempiere-rest](https://github.com/bxservice/idempiere-rest) plugin).

The UI in this repository installs it from this folder (`file:packages/idempiere-rest-client`).

Plain ES modules, no dependencies and no build step. It runs in the browser, in Capacitor apps
and in Node 20.3 or later.

## Set up

Pick an HTTP client once at start-up:

```js
import idempiere from "idempiere-rest-client";
import axios from "axios";

idempiere.setHttpClient(idempiere.getAxiosClient(axios));      // browser, with axios
// idempiere.setHttpClient(idempiere.getFetchClient());        // Node or browser, with fetch
// idempiere.setHttpClient(idempiere.getNativeClient(CapacitorHttp)); // Capacitor native HTTP

idempiere.setHostUrl("https://erp.example.com");
```

## Log in

```js
const { data } = await idempiere.auth()
    .userName("user").password("secret")
    .clientId(11).roleId(102).organizationId(11).warehouseId(103)
    .oneStepLogIn();

const token = data.token;
```

`auth()` also has `logIn`, `completeLogIn`, `getRoles`, `getOrganizations`, `getWarehouses`,
`getLanguages`, `postRefresh` and `logOut`.

## Query and save models

```js
const { condition } = idempiere;

const res = await idempiere.model("m_product")
    .authToken(token)
    .select("Value", "Name")
    .filter(condition.eq("IsSold", true))
    .filter(condition.eq("Value", condition.literal("A-100")))
    .expand(idempiere.modelExpand("m_product_po").select("C_BPartner_ID"))
    .orderBy("Value")
    .top(50)
    .get();

const all = await idempiere.model("m_product").authToken(token).orderBy("M_Product_ID").getAll(500);

await idempiere.model("m_product").authToken(token).post({ Value: "A-101", Name: "Widget" });
await idempiere.model("m_product").authToken(token).id(1000001).put({ Name: "Big widget" });
```

Query values are URL-encoded for you. `condition.literal()` quotes a string value, and refuses
one the server cannot parse (a quote or unbalanced bracket). `condition.in()` expands to one
`eq` per value, so split long lists with `condition.inChunks()` and send one request per chunk.

## Processes, references, uploads and batches

```js
await idempiere.process("my-process").authToken(token).param("AD_Org_ID", 11).runEx();
await idempiere.process("my-process").authToken(token).runJob();   // background job

await idempiere.reference("C_DocType DocBaseType").authToken(token).get();

await idempiere.batch().authToken(token)
    .add(idempiere.model("c_order").alias("order").batchPost({ /* ... */ }))
    .add(idempiere.model("c_orderline").batchPost({ C_Order_ID: idempiere.batchRef("order") }))
    .run();
```

`upload()` covers the chunked upload API: `initiate`, `putChunk`, `status`, `file`, `copy`,
`cancel` and `pending`.

## Errors and token refresh

```js
try {
    await request();
} catch (error) {
    const { title, message, noConnection } = idempiere.restError(error);
}
```

`runAuthRequest(session, request, { onRefresh, onFailedRefresh })` runs `request(session)`. On a
401 it refreshes the token once, retries, and hands the new tokens to `onRefresh`. If the token
cannot be refreshed it calls `onFailedRefresh` and rethrows.

## Deep imports

Every module is reachable by path, e.g.
`import iRestModel from "idempiere-rest-client/api/iRestModel.js"`.

## License

MIT

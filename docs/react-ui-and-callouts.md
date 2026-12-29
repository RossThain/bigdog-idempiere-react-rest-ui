# A React UI for iDempiere: what it would take, and callouts

Research notes, 7 Dec 2026. Checked against iDempiere `release-13` (39b9b80be7, Sep 2026) and
`bxservice/idempiere-rest` master (719e709, Sep 2026).

## Short answer

Callouts are **not tied to ZK**. They are tied to `GridTab`/`GridField`, which live in
`org.adempiere.base`, the same model layer the old Swing client used. A server can build a
`GridTab` with no UI, set a value, call `processFieldChange`, and read the result. idempiere-rest
already does this: since April 2026 the window endpoints take `$save=false`, a "dry run" that runs
defaults and callouts and returns the record without saving. That is the "REST route that fakes
the UI" idea, and it exists now. It has gaps (below) that a personal plugin or a small extra
endpoint could close.

## Why callouts look ZK-bound but aren't

What a callout actually depends on (`org.compiere.model.GridTab`, `org.compiere.model.Callout`):

| Dependency | UI-specific? | Notes |
|---|---|---|
| `GridTab` / `GridField` (`mTab.setValue`, `mTab.getValue`) | No | Base model layer. `GridWindow.get(ctx, windowNo, AD_Window_ID)` builds one headless. |
| Window context, `Env.getContext(ctx, WindowNo, ...)` | No, but stateful | 20 of the 61 core callout classes read it. Needs a `WindowNo` per open window, kept in a server session ctx. |
| Return string = error message | No | `processCallout` returns it; the UI decides how to show it. |
| `mTab.fireDataStatusEEvent(...)` warnings | No | 6 core callout classes. It's a listener event; any client can collect it. |
| `ICalloutUI.askForInput(...)` (callout asks the user something) | Interface in base, only impl is ZK `CalloutDialog` | No core callout uses it (0 of 61). Plugins might. |

A grep over every core class implementing `IColumnCallout` or extending `CalloutEngine` found no
`org.zkoss`, `org.adempiere.webui` or Swing imports. ZK just happens to be the only thing that
keeps a `GridTab` per open window and calls `processFieldChange` on each field edit
(`ADTabpanel` sets `gridTab.setCalloutUI(new CalloutDialog(...))`).

So the real problem is not "callouts need ZK", it's **"callouts need a live, stateful `GridTab`"**,
and REST is stateless. That is what the community discussions keep landing on.

## What already exists in idempiere-rest

### `/api/v1/windows` (experimental)

- `GET windows/{slug}/tabs`, `.../tabs/{tab}/fields`: the dictionary (tabs, fields, display logic,
  read-only logic, mandatory, lookups). Enough to render a window generically.
- `POST windows/{slug}`, `PUT windows/{slug}/{id}`, child-tab create/update: these go through
  `GridWindow`/`GridTab`, not `PO`. `DefaultGridTabSerializer.fromJson` calls
  `gridTab.setValue(field, value)` then `gridTab.processFieldChange(field)` for every field sent. So
  **callouts already run on save over REST**.
- The docs still mark it "experimental, not officially supported; use the models endpoints".

### `$save=false` dry run (issue #481, PR #482, merged 14 Apr 2026, by Heng Sin)

> "When $save=false, it is a dry run and no changes will be written to DB. This allow the parsing
> of default value and running of field callout without saving to DB."

It runs the same path, skips `dataSave` and the doc action, rolls back the transaction, and returns
the record JSON as the callouts left it. Heng Sin described it as "closer to the actual Web Client
behaviour". It is in the OpenAPI spec and Postman collection, not yet on the docs site.

Gaps I found reading the code:

1. **Callout messages are dropped.** `fromJson` ignores the string `processFieldChange` returns,
   and nothing listens for `fireDataStatusEEvent`. A callout that returns an error or a warning
   gives the client nothing.
2. **Field order is the tab's, not the user's.** `fromJson` loops over the tab's fields and fires
   a callout for each one that differs from the current value. If you send a whole unsaved form,
   callouts fire for every field in tab order, not just the one the user changed. For an existing
   record, send only the changed field.
3. **No state between calls.** Every request builds a fresh `GridWindow` with `WindowNo` hard-coded
   to `1`, loads the record, applies the JSON, and throws it all away. Each change becomes "rebuild
   the window, replay the record, run callouts". Correct but heavy, and for a new (unsaved) record
   the client must resend every value each time.
4. **Returns values only, not UI state.** It doesn't say which fields became read-only, hidden or
   mandatory. The client can evaluate display/read-only/mandatory logic itself from the field
   metadata and the returned values (ZK does the same, in `GridField.isDisplayed` etc.), or the
   server could add it.
5. **Save-time checks are skipped** in a dry run (model validators, DB constraints, doc action). A
   bot reviewer flagged this on the PR; it was merged as is. For a UI that's fine: those run on the
   real save.

### Proposed lighter callout endpoint (issue #480, open, Feb 2026, ray-idempiere)

```
POST /api/v1/callout/{windowSlug}/{tabSlug}
{ "columnName": "C_BPartner_ID", "value": 123, "recordId": 0,
  "record": { "IsSOTrx": true, "C_DocTypeTarget_ID": 132 } }
→ { "changedFields": { "PaymentRule": "P", "M_PriceList_ID": 101 }, "message": "" }
```

Plus a `hasCallout` flag on the fields endpoint, so the client only calls the server for fields
that need it. It fixes gaps 1 and 2 and keeps the response small. Still open with no maintainer
comments; the commits are on a fork. Carlos Ruiz gave it a thumbs-up, and Heng Sin said #481
doesn't replace it ("480 is a more light weight approach").

## Community view

- **Feb 2024, "Enhancing iDempiere ERP User Interface"** (Google Groups): Norbert Bede's team builds
  Angular storefronts on the REST API; "iD has REST API support for most of the endpoints you need
  to write new UI", but he puts a full UI rewrite at "2-3 years or more". Heng Sin: "Rewriting the
  UI is a massive task"; the focus should be AI. Carlos Ruiz: improve the ZK themes rather than
  rewrite.
- **2025 workshop / Budapest conference** (from search summaries; the wiki refused automated
  fetches, so not read directly): callouts were named as the main thing missing to replace ZK with
  REST front ends, because REST is stateless. Running callouts in JavaScript, in a restricted way,
  was floated. Flutter, Angular and React efforts were mentioned, and the community aims to build
  libraries for modern frameworks.
- **2026**: the two concrete answers so far are #481 (dry run, merged) and #480 (callout endpoint,
  open). The direction is "run the real callouts on the server, call them from the client", not
  "rewrite callouts in JS".
- **ADempiere (the fork)** went the same way: `adempiere-vue` issue #92 (2019) planned callouts as
  an RPC from client to server.

## Three ways to do callouts from React

1. **Use `$save=false` as is.** Works today, no server changes. When a field that has a callout
   changes, `PUT`/`POST ...?$save=false` with the record, diff the response to see what changed.
   You lose callout messages. Good enough to start.
2. **A small callout endpoint in a personal plugin**, shaped like #480: `GridWindow.get`, load the
   record or `dataNew`, apply `record`, `setValue` the trigger field, `processFieldChange`, collect
   its return string and `DataStatusEvent`s with a listener, return changed fields + messages +
   recalculated display/read-only/mandatory flags, roll back. About a day's work; could be offered
   back on #480.
3. **Stateful server-side window sessions**: keep a `GridWindow` per open React window, keyed by a
   session id, with its own `WindowNo`. Closest to ZK, cheapest per call, and can support
   `askForInput` as a round trip, but it brings back server state, timeouts and memory, which is
   what ZK already does. Only worth it if 1 or 2 turn out too slow.

Rewriting callouts in JS (the workshop idea) duplicates Java logic per callout. It doesn't scale
beyond a few hot fields like line amount = qty × price, which the client could pre-compute for
responsiveness and then confirm with the server.

Recommendation: start with 1, move to 2 when messages matter.

## What else a React iDempiere UI needs

Callouts are one piece. The rest, roughly in order:

- **Dictionary-driven rendering**: menu (`/api/v1/menutree`), window/tab/field metadata, display
  types mapped to components. This is where the swappable-component idea fits: a registry keyed by
  display type / column / window, like iDempiere's `IWebEditorFactory` / `IFormFactory`, which
  plugins override. This project's `ComponentProvider` / `ComponentRenderer` and theme hooks are
  that pattern.
- **Logic evaluation in the client**: display, read-only and mandatory logic use the `@Column@`
  context syntax (`Evaluator`). Port a small evaluator to JS, or get flags from the server per change.
- **Lookups**: table/search/list references with validation rules that depend on context
  (`@C_BPartner_ID@`). Dynamic validation is the fiddly part.
- **Grid and form views, child tabs, paging**: the windows endpoints already page and expand
  children.
- **Doc actions, processes, reports, info windows**: REST has `processes`, `infos`, `print`, and a
  `doc-action` property on save.
- **Context**: login role/org/warehouse and `#`/`$` context values. The REST token carries some;
  the client keeps the rest.
- **Not covered by REST**: custom ZK forms (`IFormController`) and ZK-only dialogs. Each of those
  must be rewritten.

Rough size: a usable generic window (list, form, lookups, callouts via dry run, save, doc action)
is a few weeks for one person. Parity with ZK across every window, form and report is the
community's "2-3 years".

## Sources

- iDempiere: `org.adempiere.base/src/org/compiere/model/GridTab.java` (`processFieldChange`,
  `processCallout`, `setCalloutUI`), `org.adempiere.base/src/org/adempiere/util/ICalloutUI.java`,
  `org.adempiere.ui.zk/WEB-INF/src/org/adempiere/webui/apps/CalloutDialog.java`,
  `.../adwindow/ADTabpanel.java:432`
- idempiere-rest: `v1/resource/WindowResource.java`, `v1/resource/impl/WindowResourceImpl.java`,
  `json/DefaultGridTabSerializer.java` (`fromJson`)
- [idempiere-rest #481: Dry run for Windows end points](https://github.com/bxservice/idempiere-rest/issues/481), [PR #482](https://github.com/bxservice/idempiere-rest/pull/482)
- [idempiere-rest #480: Callout endpoint (open)](https://github.com/bxservice/idempiere-rest/issues/480)
- [Windows endpoint docs](https://bxservice.github.io/idempiere-rest-docs/docs/api-guides/other-resources/windows)
- [Google Groups: Enhancing iDempiere ERP User Interface (2024)](https://groups.google.com/g/idempiere/c/ZJPXnnrW4fE)
- [iDempiere workshop 2025 (wiki)](https://wiki.idempiere.org/en/IDempiere_workshop_2025), [Budapest conference recap](https://idempiere.org/blog/2025/06/27/recap-idempiere-conference-workshop-in-budapest/)
- [adempiere-vue #92: Support to callouts](https://github.com/adempiere/adempiere-vue/issues/92)
- [iDempiere micro (headless)](https://idempiere-micro.github.io/web)

## Review of this project's current setup (7 Dec 2026)

What's here: a component registry (`ComponentProvider` + `ComponentRenderer`, flat string key →
component), a theme layer (`ThemeProvider` + `useThemedClass`, key → CSS class), ~9 primitives
(button, input, selector, checkbox, dialog parts, overlay, resizable div), a persisted zustand
session store (`useEnv`), and a request hook over `id-a-i` (`useAuthRequest`).

**Good:** the override-by-key instinct is right and mirrors iDempiere's factories. Every component
follows the same small pattern, so it's easy to read and extend.

**Main point: the swap point is at the wrong level.** In iDempiere, what plugins swap isn't a
button; it's an editor per display type or column (`IWebEditorFactory`), a form per `AD_Form`
(`IFormFactory`), a tab panel per tab, a process dialog, an info window. Those are chosen from
dictionary metadata, with priorities. A flat `components["iButton"]` map can't express "use my
editor for `C_BPartner_ID` on the Sales Order window, the default Search editor everywhere else".
What's needed is resolvers: `resolveEditor(field, tab, window) → Component`, tried in priority
order, falling back to the default. Swapping primitives is a design-system concern; theming covers
most of it.

**The core is missing.** The hard and interesting part of an iDempiere UI is the window model:
load window/tab/field metadata, hold record state and dirty flags, keep window context for
`@Column@` expressions, evaluate display/read-only/mandatory logic, run callouts (dry run), resolve
lookups with dynamic validation, save, doc action. That's `GridWindow`/`GridTab` in JS. Its logic should be
plain TypeScript with no React imports, so it can be tested on its own. The pieces needed:

1. REST client (`id-a-i`, or a newer client).
2. Window model: metadata, record state, context, logic evaluator, callout calls.
3. Resolver registry: metadata → component (editors, tab panels, forms, processes).
4. Primitive UI kit + theme.

Today the project has 1 and 4; 2 and 3 are where the design decisions live. Where they go: see
"Project structure".

**Smaller things in the code:**

- `DefaultIDialogButton` passes `className` to `IButton`, but `DefaultButton` ignores `className`,
  so the dialog button theme class is lost. It also forwards all props into a component that picks
  only three.
- `DefaultButton` is a `<div>`: no keyboard focus, no Enter/Space, no `disabled`. Use `<button>`.
- `ICheckBox` never changes state and never calls `onCheckChanged`.
- `IOverlay` creates and appends its DOM container at import time, a side effect that runs even if
  no overlay is ever shown, and all overlays share one container.
- `ComponentRenderer` logs an error when nothing is found, then renders `undefined` and crashes.
- Overrides replace a component wholesale. Pass the default to the override (e.g. a `Default`
  prop) so a plugin can wrap or decorate instead of copying.
- Two override systems per component (theme class map and component map) with the same key. Fine,
  but worth stating that themes are for looks and the registry is for behaviour.
- `.js` files with JSX need an esbuild loader workaround in `vite.config.js`; renaming to `.jsx`
  removes it. TypeScript would pay off here, since the whole app is driven by metadata shapes.
- `useEnv` persists the whole session (including tokens) to `localStorage`. Normal for an SPA, but
  decide it deliberately.
- Per-component request state (`useAuthRequest`) is fine for actions; for window data, a query
  cache (e.g. TanStack Query) handles caching, refetch and paging.
- Consider a headless primitive library (React Aria, Radix) for accessibility and keyboard handling
  instead of hand-building selects, dialogs and checkboxes; keep the registry and theme on top.
- Plugin delivery: overrides currently come in at build time through provider props. That's the
  right start; runtime loading (like OSGi bundles) can come later via dynamic `import()`.

## Theming: move to a design token model (7 Dec 2026)

Another of our React apps themes with design tokens: `src/core/themes/tokens.js` names a fixed set of CSS
variables (colours, fonts, spacing, radius, shadow, plus per-component tokens like `--button-bg`),
`default.js` gives values, client themes spread the default and override a few, and
`ThemeProvider` writes them onto `document.body`. CSS only ever uses `var(--token)`.

This project instead maps a component key to a CSS class (`useThemedClass`), with CSS that uses a
few ad hoc variables. Those variables are never defined anywhere, and their names are inconsistent
(`--iinput-border` vs `--iInput-border`).

Use the token model as the base layer:

- **Cheaper.** Changing a token is a CSS variable change. React doesn't re-render anything, unlike
  a context value that every component reads.
- **A theme is plain data.** It can be JSON, so it could come from the server per client, org or
  role, the way iDempiere picks a ZK theme per client. Pick it at runtime after login instead of at
  build time (`VITE_CLIENT`), because one build of an iDempiere UI serves every client.
- **Per-component tokens** (`--button-bg`, `--input-border`) let a theme restyle one component
  without a class map. That covers almost everything `useThemedClass` was for.

Resulting layers, from cheapest to most powerful:

1. Tokens: colours, sizes, per-component looks. Most customisation stops here.
2. Optional extra CSS from a theme, for things tokens can't express.
3. Component registry: different markup or behaviour.

The class map can then go. Keep a `className` prop on every basic component for one-off
adjustments.

One tweak if copying the provider: set the variables before the first paint (`useLayoutEffect`, or
apply the theme before `createRoot`), so the page doesn't flash unthemed.

## Project structure (decided 7 Dec 2026)

Feature-first. Everything a feature needs (store, logic, hooks, context, components) lives in its
folder. There is no `system/` bucket and no split by layer (`core`/`react`/`app`); that split was
considered and rejected.

```
src/
  auth/          # login flow and login screen
  env/           # build-time settings, the persisted env store (tokens, context), token refresh
  menu/          # menu tree and search
  shell/         # logged-in layout: header, side panel, tabs; opens entries through registry openers
  windowKit/     # what every window is built from: field editors, form layout, grid, field logic, lookups
  adWindow/      # record windows: window model, records, save, callouts, Find, document actions
  process/       # process page and dialog, reports
  info/          # info windows
  form/          # what a form entry opens
  dashboard/     # the Home tab and side panel gadgets
  help/          # the help panel
  feedback/      # new request and email to support
  playground/    # the basic components on one page, for development
  components/    # the basic kit (IButton, IInput, ...), shared by every feature
  registry/      # component registry and resolvers
  theme/         # tokens, themes, ThemeProvider
  rest/          # typed layer over idempiere-rest-client; raw responses become our types here
  main.tsx
fixtures/        # saved REST responses for tests
mock/            # the mock server and what it answers
```

- Features import `components/`, `windowKit/`, `registry/`, `theme/`, `rest/` and `env/`. Shared pieces
  go there, not in another feature's folder.
- "Window" means two things, so they are two folders (decided 8 Dec 2026). `adWindow/` is iDempiere's
  window onto records (AD_Window). `windowKit/` is the structure any window is built from, as ZK's
  editors (`org.adempiere.webui.editor`) serve `ADWindow`, the process dialog and `InfoPanel` alike.
- Logic that needs testing (the evaluator, record state, callout diffs) goes in plain `.ts` files
  with no React imports, inside its feature folder, and is tested directly. This is a per-file
  convention, not enforced by the folders.
- Screens a plugin may replace, like the login screen, live in their feature and are registered
  like any other component.
- The iDempiere-side plugin (callout endpoint, later) is Java with its own build and lives in a
  separate repo.
- If the project is published for the community, split into npm workspace packages then, not
  before.

## Development setup

What exists only for development:

- **Proxy.** `vite.config.ts` → `server.proxy` sends `/api` to `IDEMPIERE_SERVER_URL` from
  `.env.local`. In dev `VITE_IDEMPIERE_URL` is empty, so the app uses the page's own origin as the
  REST client's host URL (the client refuses an empty one): calls stay same-origin and go through
  the proxy, avoiding CORS. In production it is the real server, or the app is served from the same
  host.
- **Env files.** `.env.example` is committed and lists every setting. `.env.local` holds your own
  values; `*.local` is already gitignored.
- **Fixtures.** Real REST responses saved in `fixtures/`: login, a menu tree, window metadata, a
  record. Unit tests for the window logic run on them with no server. Only from the GardenWorld
  demo client, with tokens stripped.
- **Mock server.** `npm run dev:mock` answers `/api` from `mock/gardenworld.json`, so the UI runs with
  no server. `npm run dev:record` adds to that file what a real one answers.
- **Playground.** `/playground.html` in dev shows each basic component alone, and replaced by a plugin's.

## Server-side gaps, left for now (decided 8 Dec 2026)

Some ZK behaviour needs a server call that `idempiere-rest` doesn't have. These are left as they
are for now: no server work yet, and the UI doesn't fake them. The full list, with what users
notice and what server change would close each gap, is `docs/backend-limitations.md`.

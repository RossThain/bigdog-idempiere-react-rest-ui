# idempiere-react-ui

A React UI for iDempiere over its REST API: log in, show the menu, and open, edit and save any
standard window, with callouts, processes and reports, where every component can be replaced. The plan
is `tickets/2026-12-07-roadmap.md`; background and decisions are `docs/react-ui-and-callouts.md`.

## Skills

Procedures live in `.agents/skills/`, not in this file. **Before starting work that matches a row
below, read that skill and follow it.** Claude Code finds them through `.claude/skills`, a symlink
to `.agents/skills`; any other agent reads the file directly.

| When you are | Read |
|--------------|------|
| Starting a feature (menu, window, process), adding a screen, or deciding which folder code goes in | `.agents/skills/feature-structure-task/SKILL.md` |
| Adding a component (basic piece, feature piece or screen), or pulling markup out into one | `.agents/skills/component-create-task/SKILL.md` |

A `-task` skill is a procedure to follow in order. Each lists existing code that breaks its rules;
don't copy that code. `.agents/skills/README.md` covers adding and maintaining a skill.

## Commands

```bash
npm run dev         # Vite on 5173; /api goes to IDEMPIERE_SERVER_URL
npm run dev:mock    # the same without a server: answers recorded from the GardenWorld demo (mock/)
npm run dev:record  # as dev, adding what the server answers to mock/gardenworld.json
npm run typecheck   # tsc --noEmit (Vite doesn't type-check)
npm run lint
npm run build       # typecheck, then vite build
npm test            # Vitest: unit tests (*.test.ts) for plain logic, on fixtures; no server. Then the REST client's own
```

## Environment

The app needs only the server. `.env.example` lists the settings; copy it to `.env.local`
(gitignored). Users log in through the login screen; no login details go in env files.
Setting up an iDempiere server with the REST plugin to run it against: `docs/contributing.md`.

**Never touch the back end.** The UI works with a standard iDempiere and its REST plugin as they
are: no new endpoints, plugins or server changes. If
something can't be done over the existing REST API, leave it out, say so, and add it to
`docs/backend-limitations.md`.

## Project structure

Feature-first, decided in `docs/react-ui-and-callouts.md` => "Project structure":

- `src/components/` the basic kit (`IButton`, `IInput`, `IPanel`...), shared by every feature
- `src/registry/` what plugins register: components (every component and screen swappable by
  key), openers (what opens a menu entry, by its action), field editor resolvers (what edits a
  window field) and forms (by AD_Form.ClassName). `plugin.ts` merges an app's plugins into one
  registry; any entry may be `lazy()`
- `src/theme/` tokens, themes, `ThemeProvider`, brand
- `src/rest/` the typed layer over `idempiere-rest-client`; raw responses become our types here
- `packages/idempiere-rest-client/` the plain JavaScript client under it (MIT), installed as a local package
- `src/env/` the environment every feature reads: build-time settings (`env.ts`, read only by
  `main.tsx`), and the persisted
  `useEnv` store with the session's tokens and the context, by iDempiere's names (`#AD_Client_ID`);
  `runEnvRequest` runs a REST call with the token, refreshing it on a 401
- `src/windowKit/` what every kind of window is built from: field editors, form layout, grid, field
  logic (display, mandatory), lookups, and an info window's criteria, results and search
  (`useInfo`), which the info window screen and a search field's popup (`InfoLookupDialog`) both use.
  Record windows, process dialogs and info windows share it
- `src/<feature>/` everything one feature needs (`auth/`, `menu/`, `shell/`, `adWindow/` the record
  windows, `process/`, `info/` the info windows, `form/` what a form entry opens, `dashboard/` the
  Home tab and side panel gadgets, `help/` the help panel, `feedback/` requests and email to support): `screen/`, `component/`, and `domain/` for all its logic, stores and hooks
- `src/samplePlugin/` an example plugin, added by the dev entry when `VITE_SAMPLE_PLUGIN=true`. It
  imports what an outside plugin could, never a feature
- `src/playground/` the basic components on one page, `/playground.html` in dev, each also replaced by a plugin's
- `mock/` the stand-in server and its recorded answers. GardenWorld demo data only
- `fixtures/` saved REST responses for tests, `fixtures/windows/index.ts` builds window definitions
  from them. Saved from the local database, dictionary rows of EntityType D only; no records

Where a new piece goes and what may import what is feature-structure-task.

## Conventions

### Built to be a package

This will become an npm package that an app installs, then extends and changes. `App` (`src/App.tsx`)
is the root it renders; everything that app can change comes in through `AppProps`: the server,
theme, brand and plugins (`src/registry/plugin.ts`), which also bring themes by the server's ZK_THEME name
and translations. Below `App`, nothing reads
build-time settings (`import.meta.env`) or sets up the REST client. `main.tsx` is only this repo's
dev entry, rendering `App` from `.env.local`.

### Nothing client-specific in code

Never hardcode anything that differs per client or installation: product name, logo, login
heading, colours, ids. Read it from iDempiere through the server (the ZK login heading is the
`LoginHeader` message, its logo the `ZK_LOGO_LARGE` system config). If it can't be fetched yet,
leave it out. Hardcoding is only for development, in `.env.local`, never in committed code.

### Texts go through `t()`

A text the UI shows is `t("English text", ...values)` (`src/registry/translate.ts`), called while
rendering or handling an event, never at module level. It shows the login language's own message from
iDempiere (AD_Message, AD_Element) when `src/rest/messageKeys.ts` names one for that text, or a
plugin's `translations`. Names from the dictionary arrive translated.

### CSS values come from theme variables

Colours, fonts, font sizes and weights, spacing, sizes, radius and shadow are `var(--token)`,
never literals. Tokens are named in `src/theme/tokens.ts` and given values in
`src/theme/default.ts`. Reuse a token when one fits; a new one needs both files. Border widths,
opacity, z-index and layout properties (`display`, `grid-template-columns`...) are written normally.

### TypeScript, strict

Props are exported interfaces extending the root element's props, so they can be extended by
declaration merging. `tsc` runs with `strict`; keep `typecheck`, `lint` and `build` passing.
TypeScript is pinned to 6.0 because `typescript-eslint` doesn't support 7 yet.

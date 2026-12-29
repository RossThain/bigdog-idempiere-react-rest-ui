---
name: feature-structure-task
description: Create or extend a feature folder in idempiere-react-ui (auth, menu, adWindow, process, info) and decide where code goes - use when starting a roadmap phase, adding a screen, placing a store, hook or piece of logic, or when unsure whether something belongs in a feature, the basic kit, windowKit/, rest/ or registry/, or whether one folder may import another. For writing a component itself, use component-create-task.
compatibility: opencode
metadata:
  type: task
  original_file: feature-structure-task/SKILL.md
  category: architecture
  scope: idempiere-react-ui
---

# Feature Structure

The purpose of this task is to put each piece of code in the folder it belongs to, and to keep the
imports between folders pointing one way.

This is important because a feature that imports another feature, or a shared folder that imports
a feature, can no longer be replaced or moved on its own, and the project's aim is that every
component can be replaced. Untangling those imports later costs more than placing the code right now.

The folder list is `AGENTS.md` => "Project structure"; the reasoning is
`docs/react-ui-and-callouts.md` => "Project structure". This task applies them.

## TOC

- [Inside a Feature](#inside-a-feature)
- [Decide Where It Goes](#decide-where-it-goes)
- [Dependency Rules](#dependency-rules)
- [Create a Feature](#create-a-feature)
- [Add a Screen](#add-a-screen)
- [Known Non-conformance](#known-non-conformance)
- [Verify](#verify)

## Inside a Feature

`src/auth/` is the example.

| Path | Holds |
|------|-------|
| `screen/<name>/<Name>.tsx` | A whole screen (`screen/loginPage/LoginPage.tsx`), its CSS beside it, registered by key |
| `component/<name>/<Name>.tsx` | A piece the feature's screens use (`component/loginChoice/`), one folder each, registered by key |
| `domain/<name>.ts` | Logic with no React (`domain/loginTree.ts`): plain functions, tested directly, the test beside it |
| `domain/use<Name>.ts` | A hook or zustand store (`domain/useLogin.ts`) |

All of a feature's logic goes in `domain/`. Nothing sits loose at the feature's top level: it holds
only `screen/`, `component/` and `domain/`.

Add only the folders the feature needs.

## Decide Where It Goes

Answer in order. Stop at the first yes.

1. A visual piece that knows nothing about iDempiere or any feature? → the basic kit,
   `src/components/`, by component-create-task
2. A part of a window's structure that knows nothing of where its values come from: a field
   editor, the form layout, the grid, field logic (display, mandatory), lookups? → `src/windowKit/`,
   in its `component/` and `domain/`. Record windows (`adWindow/`), process dialogs and info windows
   all build from it. Records, saving, callouts, Find and document actions are `adWindow/`'s
3. A call to the server, or converting a raw REST response into our types? → `src/rest/`
4. A design token, theme or brand? → `src/theme/`
5. A setting, a session value or a context value more than one feature reads, or running a call
   with the session's token? → `src/env/`
6. Anything else → the feature it serves. If two features need it, it isn't feature code: it goes
   in one of the shared folders above, never in one feature for the other to import

## Dependency Rules

- A feature imports `components/`, `windowKit/`, `registry/`, `theme/`, `rest/` and `env/`
- A feature never imports another feature
- `components/` imports only `components/`, `registry/` and `theme/`: nothing about REST, records
  or features
- `windowKit/` imports `components/`, `registry/`, `theme/`, `rest/` and `env/`: never a feature
- `rest/` imports only the REST client package and its own files
- `env/` imports only `rest/` and the REST client package
- `registry/ComponentRegistry.ts` may import a screen's or feature component's props type
  (`import type`), so it can be registered. Nothing else in `registry/` imports a feature. `registry/openers.ts` imports
  the `MenuNode` type from `rest/`
- `samplePlugin/` imports what an app's own plugin could: `components/`, `windowKit/`, `registry/`,
  `theme/`, `rest/` and `env/`, never a feature. Only `main.tsx` imports it
- `App.tsx` and `LoggedIn.tsx` wire features together: the menu's `onOpen` goes to the shell's
  `useTabs` there, so neither feature imports the other. `App` is the root an app using this UI
  renders; `main.tsx` is only this repo's dev entry

Check a folder's outward imports:

```bash
rg -n 'from "\.\./(\.\./)*(auth|menu|shell|adWindow|process|info|form|dashboard)/' src/components src/rest src/theme src/registry src/env src/windowKit src/samplePlugin
```

## Create a Feature

1. [ ] Create `src/<feature>/` in camelCase, named after what the user sees (`menu`, `adWindow`)
2. [ ] Put its first screen in `screen/` ([Add a Screen](#add-a-screen)) and its logic, hooks and
   stores in `domain/`
3. [ ] Add calls the REST client lacks to `src/rest/` as a typed function, not inside the feature
   (decision in `tickets/2026-12-07-roadmap.md` => "Decisions")
4. [ ] Add the feature to `AGENTS.md` => "Project structure" if the list there names it

## Add a Screen

1. [ ] `src/<feature>/screen/<name>/<Name>.tsx` and `<name>.css`, written by component-create-task:
   a `Default<Name>`, the exported `<Name>` handing off to `ComponentRenderer`, `.key` and `.Default`
2. [ ] Add `<name>: <Name>Props` to `ComponentRegistry` with an `import type`, so the screen
   can be replaced
3. [ ] Build it from components only: the kit and the feature's `component/`. A part with a name of
   its own is a component, not markup in the screen
4. [ ] Render it from `App.tsx`, or, for what a menu entry opens, add it to `DEFAULT_OPENERS` in
   `App.tsx` under the entry's action (`MENU_ACTION` in `src/rest/types.ts`)

## Known Non-conformance

These predate the rules above. Don't copy them, and don't fix them unless asked; report any others
you find.

| Location | Breaks |
|----------|--------|

## Verify

```bash
npm run typecheck
npm run lint
npm run build
```

Run the import check from [Dependency Rules](#dependency-rules): only `ComponentRegistry.ts` (props
types) and the known non-conformance may show.

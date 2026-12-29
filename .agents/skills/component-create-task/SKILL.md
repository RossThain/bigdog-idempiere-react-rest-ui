---
name: component-create-task
description: Create a React component in idempiere-react-ui - a basic piece (button, input, panel, dialog part), a feature's piece (a login choice, a menu entry, a field editor) or a screen - use whenever a screen needs a new visual part, when markup inside a screen or another component has grown into a recognisable part, or when changing a component so it can still be replaced. For which folder a feature's code goes in, use feature-structure-task.
compatibility: opencode
metadata:
  type: task
  original_file: component-create-task/SKILL.md
  category: ui
  scope: idempiere-react-ui
---

# Component Create

The purpose of this task is to make every visual part its own component, in its own file, at the
right level, written in the same shape as the components already here.

This is important because every component is a public contract. Once someone overrides `iButton`,
the props it receives are an API that has to stay stable, so a component that skips the pattern
can't be swapped, and one with a careless prop surface can't be changed later.

**Every component is replaceable by key**: basic components like `IButton`, and
composites like feature pieces and screens. Leave a component out of the registry only for a highly
compelling reason, and ask the user before doing so.

## TOC

- [Every Part Is Its Own Component](#every-part-is-its-own-component)
- [Decide Where It Goes](#decide-where-it-goes)
- [How Swapping Works](#how-swapping-works)
- [Create the Files](#create-the-files)
- [Write the Component](#write-the-component)
- [Write the CSS](#write-the-css)
- [Small Screens and Touch](#small-screens-and-touch)
- [Compose, Don't Restyle](#compose-dont-restyle)
- [Override a Component](#override-a-component)
- [Known Non-conformance](#known-non-conformance)
- [Verify](#verify)

## Every Part Is Its Own Component

A screen or component file holds one component. Its markup is a composition of other components,
not raw elements with page CSS.

- [ ] Never define a second component inside another's file (a `Step` inside `LoginPage.tsx`).
  Give it its own folder
- [ ] When markup in a screen is a part you could name (a heading, a card, a row of buttons, an
  error line, one choice in a list), make it a component, even if one screen uses it today
- [ ] When a part knows nothing about the feature, it goes in the basic kit (`src/components/`)
  and the feature composes it. Check what exists before writing one: `ls src/components`
- [ ] A screen's own CSS only places its parts (width, margins, which column). Colours, fonts and
  borders come from the components it composes

`src/auth/screen/loginPage/LoginPage.tsx` is the example: `IPanel`, `IPanelHeading`, `IFormGrid`,
`IFormField`, `IInput`, `IErrorMessage`, `IPanelButtons` from the kit, plus `LoginLogo` and
`LoginChoice` from `auth/component/`.

## Decide Where It Goes

Answer in order. Stop at the first yes.

1. Does it know nothing about iDempiere, records, REST or any feature? → the basic kit,
   `src/components/<name>/I<Name>.tsx`. The examples below are written for it
2. Is it part of a window's structure (a field editor, a form row, the grid) that record windows,
   process dialogs and info windows could all use? → `src/windowKit/component/`
3. Otherwise it belongs to a feature: a screen in `screen/`, a piece in `component/`. Which feature
   and folder is feature-structure-task

Window kit and feature components and screens follow the same file rules as the kit: folder in camelCase, the
component in PascalCase, the CSS beside it in camelCase, root class the camelCase name (`.loginPage`)
and inner classes prefixed with it (`.loginPage-panel`). Only the kit uses the `I` prefix. Screens
and feature pieces are registered by key exactly like the kit: a `Default<Name>`, the exported
`<Name>` handing off to `ComponentRenderer`, `.key`, `.Default`, and an entry in
`ComponentRegistry`. The key is the camelCase name: `MenuEntry` → `"menuEntry"`.

## How Swapping Works

Every component has a key, e.g. `"iButton"`. `ComponentProvider` (`src/registry/`) maps a key to
a component: if an override is registered, `ComponentRenderer` renders it instead of the default.
`ComponentRegistry` (`src/registry/ComponentRegistry.ts`) maps each key to its props, so an
override is type-checked against the props of the key it replaces.

So a component is two parts: a `Default<Name>` that renders the markup, and an exported `I<Name>`
that only hands off to `ComponentRenderer`.

The look comes from design tokens, not from the component: `ThemeProvider` (`src/theme/`) writes a
theme's tokens onto the document root as CSS variables, and component CSS reads them. Restyling is
a token change; different markup or behaviour is an override.

## Create the Files

1. [ ] Check it doesn't exist already: `ls src/components`
2. [ ] Create the folder in camelCase: `src/components/textArea/`. Parts of one component may share
   a folder (the dialog parts) or sit in subfolders (`resizableDiv/div/`, `resizableDiv/button/`)
3. [ ] `ITextArea.tsx`: `I` + PascalCase name, matching the default export
4. [ ] `iTextArea.css` beside it: the key as the file name
5. [ ] Add the key to `ComponentRegistry` in `src/registry/ComponentRegistry.ts`

## Write the Component

Copy `IInput` for a form field, `IDialog` for a container.

```tsx
import './iTextArea.css'
import type {ChangeEvent, ComponentProps} from "react";
import ComponentRenderer from "../../registry/ComponentRenderer";

const KEY = "iTextArea" as const;

export interface ITextAreaProps extends ComponentProps<"textarea"> {
    onTextChange?: (value: string) => void;
}

const DefaultITextArea = ({ className, onTextChange, onChange, ...rest }: ITextAreaProps) => {
    const appliedClass = KEY + (className ? " " + className : "");

    const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
        if(onChange) onChange(e);
        if(onTextChange) onTextChange(e.target.value);
    }

    return (
        <textarea
            {...rest}
            className={appliedClass}
            onChange={handleChange}
        />
    )
}

const ITextArea = (props: ITextAreaProps) => {
    return <ComponentRenderer
        componentKey={KEY}
        defaultComp={DefaultITextArea}
        props={props}
    />
}

ITextArea.key = KEY;
ITextArea.Default = DefaultITextArea;

export default ITextArea;
```

Then register the key:

```ts
import type {ITextAreaProps} from "../components/textArea/ITextArea";

export interface ComponentRegistry {
    // ...
    iTextArea: ITextAreaProps;
}
```

- `KEY` is `"i"` + the PascalCase name: `ITextArea` → `"iTextArea"`, declared `as const` so
  `ITextArea.key` keeps its literal type. Never change a key once it exists; overrides and themes
  and CSS are registered against it
- Attach the key as `I<Name>.key` so callers register overrides with `ITextArea.key`, never a typed
  string. Attach the default as `I<Name>.Default`, so an override can wrap it instead of copying it.
  Fixed option sets go on the export too, as `as const` objects: `IButton.type`,
  `IResizableDiv.direction`
- Props are an exported `interface I<Name>Props` that extends the root element's props
  (`ComponentProps<"textarea">`), so they can be extended by declaration merging. Use an
  `interface`, not a `type`: only interfaces merge. With no props of its own it stays an empty
  `interface IDialogProps extends ComponentProps<"div"> {}`
- `Default<Name>` is not exported on its own; it is reached through `I<Name>.Default`
- The default takes `className` and `...rest`, appends `className` to the key as its root class, and spreads
  `rest` onto the root element. Every override receives the same props, so keep them to what the
  matching HTML element takes, plus a few `on<Something>` callbacks
- Use the real HTML element: `<button>`, `<input>`, `<select>`, `<textarea>`. It gives keyboard,
  focus and `disabled` for free
- Name callbacks after what happened, giving the plain value: `onTextChange(value)`,
  `onSelect(option)`, `onCheckChanged(checked)`. Keep the native `onChange(event)` working too
- State the user changes is controlled when the caller passes a value (`isChecked`), and internal
  when not (`defaultChecked`): see `ICheckBox`
- No work at import time. Anything touching `document` goes in a hook (`useEffect`), not at module
  level: see `IOverlay`
- No business or iDempiere logic. Basic components know nothing about records, fields or REST

## Write the CSS

```css
.iTextArea {
    margin: 0;
    padding: var(--input-padding-y) var(--input-padding-x);
    border: 1px solid var(--input-border);
    border-radius: var(--input-radius);
    background: var(--input-bg);
    color: var(--input-text);
    font-family: var(--font-family);
    font-size: var(--input-font-size);
}

.iTextArea:disabled {
    opacity: 0.5;
}
```

- The root class is the key (`.iTextArea`). Inner classes are prefixed with it
  (`.iTextArea-counter`); CSS is global, so the prefix keeps components apart
- A state or variant is a second class on the root: `.iButton.muted`, `.iCheckBox.checked`
- Colours, fonts, font sizes and weights, spacing, sizes, radius and shadow are always
  `var(--token)`, never literals. Border widths, opacity and z-index may be literal
- Tokens are named in `src/theme/tokens.ts` and given values in `src/theme/default.ts`. Reuse a
  component's tokens when it looks like one (a text area uses the input tokens). Give it its own
  (`--text-area-bg`) only when a theme should style it apart; add the name to `TOKENS` and a value
  to `defaultTheme`, usually `tokenVar` of a base token so a theme's colour change reaches it
- Native elements carry browser styles. Reset what the component sets itself: `margin: 0`, and on
  a `<button>` `font: inherit` before the font tokens

## Small Screens and Touch

The UI works from a 360px phone up. Here it departs from ZK, which only shrinks.

- Inside a window, follow the window's own width: `@container window (max-width: 640px)`
  (`windowPage.css` names the container). Elsewhere, `@media` at the widths in
  `src/theme/media.ts`: 700px a phone, 1000px too narrow for the side panel
- When the markup changes, not only the CSS, use `useMediaQuery(MEDIA.phone)` from that file
- Sizes for a finger are theme tokens: `src/theme/touch.ts` gives the ones that change where the
  pointer is coarse. Read sizes from tokens and a component gets them without a rule of its own
- A dialog that holds a grid or fills what it is given takes `fillsPhone` on its `IDialog`
- Nothing may need hover or a double click: on touch a tap on a record's row opens it
- `window.innerWidth` grows on a phone when something overflows: measure
  `document.documentElement.clientWidth`
- Close a popup on `pointerdown` outside it; iOS sends no `mousedown` for a tap on plain content

## Compose, Don't Restyle

A component that contains another basic component renders that component's `I<Name>`, not its own
markup, so an override of the inner one still applies. `IDialogButton` renders `IButton`; a dialog
is built from `IOverlay`, `IDialog`, `IDialogHeading`, `IDialogMessage`, `IDialogButtonContainer`
and `IDialogButton` (see `src/playground/examples.tsx`).

## Override a Component

```tsx
const MyButton = ({ children, ...rest }: IButtonProps) => (
    <IButton.Default {...rest}>★ {children}</IButton.Default>
);

const plugins: Plugin[] = [{ name: "myApp", components: { [IButton.key]: MyButton } }];

<App hostUrl={serverUrl} plugins={plugins} />
```

A plugin (`src/registry/plugin.ts`) also carries openers, field editors and forms;
`src/samplePlugin/` is an example. Build the list once, outside any component. A new object on every render re-renders every
component in the app. An override whose props don't match its key's entry in `ComponentRegistry`
fails `npm run typecheck`.

A key, or props on an existing one, are added by declaration merging:

```ts
declare module "../registry/ComponentRegistry" {
    interface ComponentRegistry {
        myWidget: MyWidgetProps;
    }
}
```

To restyle instead, make a theme: a plain object spreading the default, passed to `App` as `theme`
at runtime.

```ts
const clientTheme: Theme = { ...defaultTheme, [TOKENS.colorPrimary]: "#c0392b" };
```

## Known Non-conformance

These predate the rules above. Don't copy them, and don't fix them unless asked; report any others
you find.

| Location | Breaks |
|----------|--------|
| `IResizableDiv` | `className` goes on the inner resized `div`, not the root, because that is the element callers size |
| `iResizableDivButton.css` | Direction classes (`.north`, `.east`...) are unprefixed global names |

## Verify

```bash
npm run typecheck
npm run lint
npm run build
npm run dev
```

`typecheck` catches props that don't match, a key missing from `ComponentRegistry` and a wrong
import path; `build` runs it too, because Vite doesn't type-check. Then add the component to
`src/playground/examples.tsx` and check it at `/playground.html` in the dev server, once as is and
once with "Replace it" ticked, to prove the swap works.

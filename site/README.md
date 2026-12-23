# quadscan site

The landing page, the docs and the live examples of quadscan. Static, built
with [Astro](https://astro.build) and deployed to GitHub Pages.

```sh
npm ci            # in the repository root first: the examples import ../src
npm ci            # then here
npm run dev       # http://localhost:4321/quadscan
npm run build     # static site in dist/
npm run preview   # serves dist/
```

## Layout

| Path | What lives there |
| --- | --- |
| `src/pages` | The routes: landing, `docs/[...slug]`, `examples/*` |
| `src/content/docs` | The docs, in markdown |
| `src/demos` | The live examples (React), listed in `registry.ts` |
| `src/components`, `src/layouts` | Header, sidebar, page shells |
| `src/styles/globals.css` | The site's own classes |
| `vendor/tactui` | The UI components, compiled (see below) |
| `scripts` | `vendor-tactui.mjs` and `audit-layout.mjs` |

## UI components

The controls and surfaces (buttons, tabs, cards, sliders, the search palette)
are [tactui](vendor/tactui/README.md) components. This repository carries a
compiled build of them in `vendor/tactui`, not their source. Import them by
file name:

```tsx
import { Button } from 'tactui/button';
```

To take a newer build, or to add a component to the list in
`scripts/vendor-tactui.mjs`, run this with a local checkout of tactui:

```sh
TACTUI_DIR=/path/to/tactui npm run vendor:tactui
```

Tailwind is here for page layout only (grids, spacing, type sizes). Colors and
surfaces come from tactui's tokens.

## Nothing moves

A page must not shift while it loads, and a control must not push the page
around when it is used. Results land in boxes that already have their size
(`.stage`, `.stat`, `.status-line`, `.tray` in `globals.css`).

`npm run audit:layout` checks it in a real browser: every page at desktop and
phone width, the search, the theme switch, the phone menu, and every example
from its first click to its result. It needs the site running and Chromium
installed once:

```sh
npx playwright install chromium
npm run build && npm run preview &
npm run audit:layout -- http://127.0.0.1:4321/quadscan
```

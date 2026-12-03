---
title: Getting Started
description: Install quadscan and run your first scan in 30 seconds.
order: 10
group: Introduction
---

# Getting Started

`quadscan` detects the four corners of a document in a photo and
perspective-warps it to an axis-aligned rectangle. All in the browser, no
backend.

## Install

```bash
npm install quadscan
# or
pnpm add quadscan
# or
yarn add quadscan
# or
bun add quadscan
```

Works with any bundler that understands ES modules (Vite, webpack, esbuild,
Rollup, Parcel, Bun, …). The package is `sideEffects: false` and ships ESM.

Or, no bundler:

```html
<script src="https://cdn.jsdelivr.net/npm/quadscan@1/dist/quadscan.iife.js"></script>
<script>
  Quadscan.scan(image).then((r) => {
    console.log(r.corners); // { topLeft, topRight, bottomRight, bottomLeft }
  });
</script>
```

The IIFE build inlines the `onnxruntime-web` JavaScript and exposes the
`Quadscan` class as a global. The error classes are on it too
(`Quadscan.ModelLoadError`, …).

## Hello world

```ts
import { Quadscan } from 'quadscan';

const result = await Quadscan.scan(file, { mode: 'extract' });

if (result.success) {
  console.log(result.corners); // { topLeft, topRight, bottomRight, bottomLeft }
  console.log(result.output);  // HTMLCanvasElement, the warped doc
} else {
  console.warn(result.message);
}
```

That's it. The static `Quadscan.scan()` lazily instantiates a singleton on
first call: the `onnxruntime-web` WASM runtime (~2 MB compressed) and the
4.5 MB DocAligner model are fetched once and cached by the browser.

## What you'll see

`scan()` returns a [`ScanResult`](/docs/api#scanresult):

```ts
{
  success: true,
  message: 'OK',
  confidence: 0.94,
  output: <HTMLCanvasElement>, // the warped doc
  corners: { topLeft, topRight, bottomRight, bottomLeft },
  timings: [ { step: 'preprocess', ms: 8 }, ... ],
  debug: null
}
```

A failed detection (no document found) comes back as
`{ success: false, message }`, **not** an exception. True system errors
(network failure loading the model, malformed input) **do** throw. See
[Troubleshooting](/docs/troubleshooting).

## What to read next

- [API reference](/docs/api): full surface area of the `Quadscan` class.
- [Real-time webcam](/docs/recipes/webcam): warm instance + `mode: 'detect'`.
- [Manual corner correction](/docs/recipes/manual-corners): `Quadscan.extract`
  with user-provided corners.
- [Self-hosting model and WASM](/docs/recipes/self-hosting): bundle the model
  and ORT runtime as your own assets.

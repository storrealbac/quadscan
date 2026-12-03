---
title: Self-hosting model & runtime
description: Bundle the .onnx model and ORT .wasm files with your own app.
order: 50
group: Recipes
---

# Self-hosting model & runtime

By default quadscan fetches both:

- the `.onnx` model from `cdn.jsdelivr.net/npm/quadscan@<version>/models/...`
- the `onnxruntime-web` `.wasm` runtime from `cdn.jsdelivr.net/npm/onnxruntime-web@<version>/dist/`

That makes the install zero-config. But if you need to ship offline, run
behind a strict CSP, or want full control over caching headers, you can
serve both yourself.

## 1. Bundle the model

The package exposes the LCNet model via a subpath export:

```ts
// Vite / webpack: ?url asks the bundler to copy the file into the build and return a hashed URL.
import lcnetUrl from 'quadscan/models/lcnet?url';

const q = new Quadscan({ modelUrl: lcnetUrl });
```

The exports map (defined in the package):

```jsonc
{
  "exports": {
    ".": { "import": "./dist/quadscan.js", "types": "./dist/index.d.ts" },
    "./models/lcnet": "./models/lcnet100_h_e_bifpn_256_fp32.onnx"
  }
}
```

FastViT (13 MB) isn't in the npm package. Download
`models/fastvit_t8_h_e_bifpn_256_fp32.onnx` from the
[GitHub repo](https://github.com/storrealbac/quadscan/tree/main/models), serve
it yourself, and pass its URL as `modelUrl`. Keep `fastvit` in the file
name, or pass `normalization: 'minus-one-one'`.

Alternatively, copy the `.onnx` into `public/` yourself and point at the
public URL.

## 2. Bundle the ORT runtime

```bash
npm install onnxruntime-web
```

Copy `node_modules/onnxruntime-web/dist/*.wasm` (and the matching
`*.mjs` loader scripts) into `public/ort/` during your build. Then:

```ts
const q = new Quadscan({
  modelUrl: lcnetUrl,
  wasmPaths: '/ort/', // must end with a trailing slash
});
```

`wasmPaths` is passed straight to `ort.env.wasm.wasmPaths`. It tells ORT
where to look for `ort-wasm-simd-threaded.wasm` etc. Whatever path you
pass must serve those files with `application/wasm` MIME and (for the
threaded build) `Cross-Origin-Opener-Policy: same-origin` +
`Cross-Origin-Embedder-Policy: require-corp`.

## 3. CSP

If you serve under a strict Content-Security-Policy, you'll need:

```
script-src 'self' 'wasm-unsafe-eval';
connect-src 'self';
worker-src 'self' blob:;
```

`wasm-unsafe-eval` is required by `onnxruntime-web`'s WASM execution
provider. `worker-src 'self' blob:` is needed because ORT spawns its
threaded worker from a Blob URL.

With the default `wasmPaths`, ORT imports its `.mjs` loader script from
jsDelivr, so a CSP that keeps `https://cdn.jsdelivr.net` out of
`script-src` makes model loading fail. Either self-host the runtime as
in step 2, or add `https://cdn.jsdelivr.net` to both `script-src` and
`connect-src`.

<p align="center">
  <img src="site/public/favicon.svg" alt="quadscan" width="96" height="96" />
</p>

<h1 align="center">quadscan</h1>

<p align="center">
  ML-powered document scanner for the browser.<br/>
  Detects the four corners of a document and warps it to an axis-aligned rectangle.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/quadscan"><img src="https://img.shields.io/npm/v/quadscan.svg" alt="npm" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/npm/l/quadscan.svg" alt="license" /></a>
  <a href="https://bundlephobia.com/package/quadscan"><img src="https://img.shields.io/bundlephobia/minzip/quadscan?label=gz" alt="bundle" /></a>
</p>

<p align="center">
  <strong><a href="https://storrealbac.github.io/quadscan">Documentation</a></strong>
  &nbsp;·&nbsp;
  <strong><a href="https://storrealbac.github.io/quadscan/examples/basic">Live demo</a></strong>
</p>

---

Runs in the browser. No backend: images never leave the page.

```ts
import { Quadscan } from 'quadscan';
const r = await Quadscan.scan(file, { mode: 'extract' });
console.log(r);
// { success: true, corners: { topLeft, topRight, bottomRight, bottomLeft },
//   output: HTMLCanvasElement, confidence: 0.95, timings: [...] }
```

Powered by [DocAligner](https://github.com/DocsaidLab/DocAligner) (LCNet-100
default, FastViT-T8 opt-in) running on the WASM backend of `onnxruntime-web`.
~7 KB gz of library code; the `onnxruntime-web` runtime (~20 KB gz of JS plus
~2 MB compressed WASM) and the 4.5 MB model are fetched lazily from jsDelivr
on the first `scan()`. Both can be
[self-hosted](https://storrealbac.github.io/quadscan/docs/recipes/self-hosting).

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

Or via CDN, no bundler:

```html
<script src="https://cdn.jsdelivr.net/npm/quadscan@1/dist/quadscan.iife.js"></script>
<script>
  Quadscan.scan(image).then((r) => {
    console.log(r.corners); // { topLeft, topRight, bottomRight, bottomLeft }
  });
</script>
```

## Usage

```ts
import { Quadscan } from 'quadscan';

// Lazy singleton, fine for one-off scans
const r = await Quadscan.scan(image, { mode: 'extract' });
console.log(r);

// Warm instance. Keeps the ORT session hot across calls.
const q = new Quadscan({ model: 'fastvit' });
await q.initialize();
for (const frame of frames) {
  const r = await q.scan(frame, { mode: 'detect' });
  console.log(r.corners);
}
q.dispose();
```

Accepts `HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | ImageBitmap | ImageData | Blob | File`.

## Why quadscan

Existing browser scanners use classical CV (Canny + contours). That works
on clean photos and breaks on shadows, low contrast, or beige documents
on beige tables. quadscan runs a small ConvNet trained on DocAligner's
dataset. Robust to those cases at the cost of ~5 MB of weights downloaded
once and cached.

| | quadscan | jscanify | OpenCV.js |
| --- | --- | --- | --- |
| Approach | ML (ONNX) | Canny + contours | Canny + contours |
| Library bundle | ~7 KB gz | ~31 MB | ~30 MB |
| Robust to shadows / low contrast | yes | no | partial |
| TypeScript | yes | no | yes |

## Documentation

Full API reference, interactive examples, and recipes:
**<https://storrealbac.github.io/quadscan>**

## License

MIT. See [LICENSE](./LICENSE).

Detector model: [DocAligner](https://github.com/DocsaidLab/DocAligner) by
DocsaidLab, distributed under Apache 2.0. Attribution lives in
[`licenses/DocAligner-LICENSE.txt`](./licenses/DocAligner-LICENSE.txt).

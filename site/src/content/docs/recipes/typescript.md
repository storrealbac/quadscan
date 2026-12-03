---
title: TypeScript patterns
description: Narrowing ScanResult and using-declarations.
order: 60
group: Recipes
---

# TypeScript patterns

All public types are re-exported from `quadscan`. No `dist/types/...`
hopping required.

## Narrowing `ScanResult.success`

`ScanResult.success` is a plain `boolean`, not a discriminant: checking it
doesn't narrow `corners`, `confidence` or `output`, which stay nullable.
On success, `corners` and `confidence` are always set, and `output` is set
when `mode` is `'extract'`:

```ts
import { Quadscan } from 'quadscan';

const r = await Quadscan.scan(file, { mode: 'extract' });

if (r.success && r.corners) {
  r.corners.topLeft.x;     // ok: narrowed by `r.corners`
  r.output;                // HTMLCanvasElement | ImageData | string | null
} else {
  // r.message is the failure reason
  console.warn(r.message);
}
```

To narrow in one place, write a guard:

```ts
import type { ScanResult } from 'quadscan';

interface SuccessResult extends ScanResult {
  success: true;
  corners: NonNullable<ScanResult['corners']>;
  confidence: number;
}

function isSuccess(r: ScanResult): r is SuccessResult {
  return r.success && r.corners !== null;
}
```

## Re-exporting library types

If your app passes corners across module boundaries, alias the types in a
shared module:

```ts
// types/scan.ts
export type {
  CornerPoint,
  CornerPoints,
  CornerPointsInput,
  ScanResult,
  ScanOptions,
} from 'quadscan';
```

Then `import type { CornerPoints } from '@/types/scan'` everywhere. Easier
to refactor later (e.g. wrap with your own shape).

## `using` declarations

Quadscan implements `Symbol.dispose`. With TypeScript 5.2+ and a target of
ES2022 or later you can scope an instance:

```ts
{
  using q = new Quadscan({ model: 'fastvit' });
  await q.initialize();
  for (const img of images) {
    const r = await q.scan(img, { mode: 'extract' });
    // ...
  }
} // q.dispose() called automatically here
```

Particularly handy in routes / page-level handlers where you want a fresh
session per page view.

## Strict input types

`ScanInput` is the union of accepted shapes:

```ts
import type { ScanInput } from 'quadscan';

function preprocess(input: ScanInput) {
  // ...
}
```

If you receive untyped data (e.g. from an event), narrow before calling
`scan`:

```ts
const data: unknown = getFromSomewhere();
if (
  data instanceof Blob ||
  data instanceof File ||
  data instanceof HTMLImageElement ||
  data instanceof HTMLCanvasElement
) {
  await Quadscan.scan(data);
}
```

`Quadscan.scan` throws `InvalidInputError` on a bad shape. Narrowing
upstream is just nicer DX.

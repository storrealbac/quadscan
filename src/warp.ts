import { DegenerateQuadError } from './errors';
import { computeHomography } from './homography';
import type { CornerPoints, Point } from './types';

/**
 * Perspective-warp `source` so the quad described by `corners` becomes an axis-aligned
 * rectangle. Output dims are inferred from the quad's max side lengths and downscaled
 * uniformly if the longest side exceeds `maxOutputDimension`.
 */
export function warp(
  source: HTMLCanvasElement,
  corners: CornerPoints,
  maxOutputDimension: number,
): HTMLCanvasElement {
  const { topLeft: tl, topRight: tr, bottomRight: br, bottomLeft: bl } = corners;
  const widthTop = dist(tl, tr);
  const widthBot = dist(bl, br);
  const heightLeft = dist(tl, bl);
  const heightRight = dist(tr, br);

  let outW = Math.round(Math.max(widthTop, widthBot));
  let outH = Math.round(Math.max(heightLeft, heightRight));
  if (!(outW > 0 && outH > 0)) {
    throw new DegenerateQuadError('The four corners span less than one pixel.');
  }

  const longest = Math.max(outW, outH);
  if (longest > maxOutputDimension) {
    const scale = maxOutputDimension / longest;
    outW = Math.max(1, Math.round(outW * scale));
    outH = Math.max(1, Math.round(outH * scale));
  }

  const dstPoints: Point[] = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 },
  ];
  const srcPoints: Point[] = [tl, tr, br, bl];
  // dst → src so we can sample for each output pixel.
  const H = computeHomography(dstPoints, srcPoints);

  const srcCtx = source.getContext('2d');
  if (!srcCtx) throw new Error('warp: source canvas has no 2D context');
  const srcImg = srcCtx.getImageData(0, 0, source.width, source.height);
  const srcData = srcImg.data;
  const srcW = source.width;
  const srcH = source.height;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const outCtx = out.getContext('2d');
  if (!outCtx) throw new Error('warp: output canvas has no 2D context');
  const outImg = outCtx.createImageData(outW, outH);
  const outData = outImg.data;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const w = H[6]! * x + H[7]! * y + H[8]!;
      const sx = (H[0]! * x + H[1]! * y + H[2]!) / w;
      const sy = (H[3]! * x + H[4]! * y + H[5]!) / w;

      // Out-of-bounds → leave transparent black (createImageData zero-inits).
      if (sx < 0 || sy < 0 || sx > srcW - 1 || sy > srcH - 1) continue;

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(x0 + 1, srcW - 1);
      const y1 = Math.min(y0 + 1, srcH - 1);
      const tx = sx - x0;
      const ty = sy - y0;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;
      const outIdx = (y * outW + x) * 4;

      for (let ch = 0; ch < 4; ch++) {
        const v00 = srcData[i00 + ch]!;
        const v10 = srcData[i10 + ch]!;
        const v01 = srcData[i01 + ch]!;
        const v11 = srcData[i11 + ch]!;
        const a = v00 * (1 - tx) + v10 * tx;
        const b = v01 * (1 - tx) + v11 * tx;
        outData[outIdx + ch] = Math.round(a * (1 - ty) + b * ty);
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return out;
}

function dist(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

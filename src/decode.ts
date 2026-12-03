import type { CornerPoint } from './types';

export const HEATMAP_SIZE = 128 as const;
export const DECODE_RADIUS = 4 as const;
export const CENTROID_THRESHOLD_RATIO = 0.3 as const;

/**
 * Decode a [4, 128, 128] heatmap to 4 sub-pixel corner coordinates in source-image space.
 * Returns null when any channel's max confidence is below `minConfidence`.
 *
 * Per channel: argmax → window radius 4 → weighted centroid over pixels ≥ 0.3 × max.
 */
export function decodeCorners(
  heatmap: Float32Array,
  sourceWidth: number,
  sourceHeight: number,
  minConfidence: number,
): CornerPoint[] | null {
  const H = HEATMAP_SIZE;
  const W = HEATMAP_SIZE;
  const C = 4;
  const sx = sourceWidth / W;
  const sy = sourceHeight / H;
  const corners: CornerPoint[] = [];

  for (let c = 0; c < C; c++) {
    const off = c * H * W;
    let maxV = Number.NEGATIVE_INFINITY;
    let maxIdx = 0;
    for (let i = 0; i < H * W; i++) {
      const v = heatmap[off + i] ?? 0;
      if (v > maxV) {
        maxV = v;
        maxIdx = i;
      }
    }
    if (maxV < minConfidence) return null;

    const px = maxIdx % W;
    const py = (maxIdx - px) / W;
    const x0 = Math.max(0, px - DECODE_RADIUS);
    const x1 = Math.min(W - 1, px + DECODE_RADIUS);
    const y0 = Math.max(0, py - DECODE_RADIUS);
    const y1 = Math.min(H - 1, py + DECODE_RADIUS);
    const thr = CENTROID_THRESHOLD_RATIO * maxV;

    let sumW = 0;
    let sumX = 0;
    let sumY = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const v = heatmap[off + y * W + x] ?? 0;
        if (v >= thr) {
          sumW += v;
          sumX += v * x;
          sumY += v * y;
        }
      }
    }
    const cxH = sumW > 0 ? sumX / sumW : px;
    const cyH = sumW > 0 ? sumY / sumW : py;

    // Heatmap cell i covers source pixels [i·s, (i+1)·s); its centre is (i + 0.5)·s - 0.5
    // in pixel-centre coordinates, the same mapping as resizing the heatmap to the source.
    corners.push({
      x: (cxH + 0.5) * sx - 0.5,
      y: (cyH + 0.5) * sy - 0.5,
      confidence: maxV,
    });
  }

  return corners;
}

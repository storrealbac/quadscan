import { DegenerateQuadError, QuadscanError } from './errors';
import type { CornerPoint, CornerPoints, Point } from './types';

/**
 * Reorder 4 unordered corners into TL/TR/BR/BL.
 *
 * The corners are sorted by angle around their centroid, which gives the
 * quad's boundary in clockwise order (image y grows downwards) at any
 * rotation. Of the four ways to label that ring, the one whose top and bottom
 * edges point most to the right and whose left and right edges point most
 * downwards wins, so a skewed or perspective-distorted page keeps its
 * orientation even when a side corner has the smallest `x + y`.
 *
 * @throws QuadscanError ('INTERNAL_ERROR') if the input doesn't contain exactly 4 corners
 *   (should not happen in normal use: decode always returns 4 corners or null).
 * @throws DegenerateQuadError if the 4 corners don't form a convex quadrilateral
 *   (concave, collinear or coincident corners).
 */
export function reorderTLTRBRBL(corners: CornerPoint[]): CornerPoints {
  if (corners.length !== 4) {
    throw new QuadscanError(
      `reorderTLTRBRBL: expected 4 corners, got ${corners.length}`,
      'INTERNAL_ERROR',
    );
  }
  const cx = corners.reduce((s, p) => s + p.x, 0) / 4;
  const cy = corners.reduce((s, p) => s + p.y, 0) / 4;
  const ring = [...corners].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );

  let start = 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < 4; i++) {
    const [tl, tr, br, bl] = [0, 1, 2, 3].map((k) => ring[(i + k) % 4]!) as [
      CornerPoint,
      CornerPoint,
      CornerPoint,
      CornerPoint,
    ];
    const score = tr.x + br.x - tl.x - bl.x + (bl.y + br.y - tl.y - tr.y);
    if (score > bestScore) {
      bestScore = score;
      start = i;
    }
  }
  const [topLeft, topRight, bottomRight, bottomLeft] = [0, 1, 2, 3].map(
    (k) => ring[(start + k) % 4]!,
  ) as [CornerPoint, CornerPoint, CornerPoint, CornerPoint];

  const ordered = { topLeft, topRight, bottomRight, bottomLeft };
  if (!isConvexQuad(ordered)) {
    throw new DegenerateQuadError(
      'The four corners do not form a convex quadrilateral (concave, collinear or coincident corners).',
    );
  }
  return ordered;
}

/**
 * True when TL → TR → BR → BL walks the boundary of a convex quadrilateral
 * with non-zero area, in either direction. False for self-intersecting
 * (bow-tie), concave, collinear or coincident corners.
 */
export function isConvexQuad(corners: {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
}): boolean {
  const p = [corners.topLeft, corners.topRight, corners.bottomRight, corners.bottomLeft];
  let sign = 0;
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % 4]!;
    const c = p[(i + 2) % 4]!;
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (cross === 0 || !Number.isFinite(cross)) return false;
    const s = Math.sign(cross);
    if (sign !== 0 && s !== sign) return false;
    sign = s;
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2 >= 1;
}

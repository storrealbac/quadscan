import { DegenerateQuadError, QuadscanError } from './errors';
import type { CornerPoint, CornerPoints } from './types';

/**
 * Reorder 4 unordered corners into TL/TR/BR/BL by quadrant relative to the centroid.
 *
 * Limitation: fails for documents rotated more than ~45°. A corner can fall
 * into the wrong quadrant. Roadmap item for v2.0.
 *
 * @throws QuadscanError ('INTERNAL_ERROR') if the input doesn't contain exactly 4 corners
 *   (should not happen in normal use: decode always returns 4 corners or null).
 * @throws DegenerateQuadError if the 4 corners can't be assigned to 4 distinct quadrants
 *   (collinear inputs, or rotation past 45°).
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

  let topLeft: CornerPoint | undefined;
  let topRight: CornerPoint | undefined;
  let bottomRight: CornerPoint | undefined;
  let bottomLeft: CornerPoint | undefined;

  for (const p of corners) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    if (dx < 0 && dy < 0) topLeft = p;
    else if (dx >= 0 && dy < 0) topRight = p;
    else if (dx >= 0 && dy >= 0) bottomRight = p;
    else bottomLeft = p;
  }

  if (!topLeft || !topRight || !bottomRight || !bottomLeft) {
    throw new DegenerateQuadError(
      'Could not assign all four corners to distinct TL/TR/BR/BL quadrants. ' +
        'Likely causes: the corners are collinear, or the document is rotated more than ~45°.',
    );
  }
  return { topLeft, topRight, bottomRight, bottomLeft };
}

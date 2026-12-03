import { DegenerateQuadError } from './errors';
import type { Point } from './types';

/**
 * 3×3 homography stored as a flat Float64Array of length 9 in row-major order:
 *   [h11, h12, h13, h21, h22, h23, h31, h32, h33]
 * Maps src → dst by: dst = H * src / w  (w = h31*x + h32*y + h33)
 */
export type Homography = Float64Array;

/**
 * Compute the 3×3 homography that maps `src` (4 points) → `dst` (4 points) via DLT.
 * @throws DegenerateQuadError if the linear system is singular (collinear / coincident inputs).
 */
export function computeHomography(src: Point[], dst: Point[]): Homography {
  if (src.length !== 4 || dst.length !== 4) {
    throw new Error('computeHomography: needs exactly 4 source and 4 destination points');
  }
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i]!;
    const { x: u, y: v } = dst[i]!;
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solve8(A, b);
  const H = new Float64Array(9);
  for (let i = 0; i < 8; i++) H[i] = h[i]!;
  H[8] = 1;
  return H;
}

/**
 * Apply a 3×3 homography to a 2D point.
 */
export function applyHomography(H: Homography, x: number, y: number): Point {
  const w = H[6]! * x + H[7]! * y + H[8]!;
  return {
    x: (H[0]! * x + H[1]! * y + H[2]!) / w,
    y: (H[3]! * x + H[4]! * y + H[5]!) / w,
  };
}

/**
 * Solve an 8×8 linear system A·h = b via Gauss-Jordan with partial pivoting.
 */
function solve8(A: number[][], b: number[]): number[] {
  const n = 8;
  const M: number[][] = A.map((row, i) => [...row, b[i]!]);

  for (let col = 0; col < n; col++) {
    // Partial pivot: largest |M[row][col]| at or below row=col.
    let pivot = col;
    let pivotVal = Math.abs(M[col]![col]!);
    for (let row = col + 1; row < n; row++) {
      const v = Math.abs(M[row]![col]!);
      if (v > pivotVal) {
        pivot = row;
        pivotVal = v;
      }
    }
    if (pivotVal < 1e-12) {
      throw new DegenerateQuadError(
        'The four corners do not define a perspective transform (collinear or coincident corners).',
      );
    }
    if (pivot !== col) {
      [M[col], M[pivot]] = [M[pivot]!, M[col]!];
    }
    const piv = M[col]![col]!;
    for (let j = col; j <= n; j++) M[col]![j]! /= piv;
    M[col]![col] = 1;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row]![col]!;
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) {
        M[row]![j]! -= factor * M[col]![j]!;
      }
    }
  }

  const x = new Array<number>(n);
  for (let i = 0; i < n; i++) x[i] = M[i]![n]!;
  return x;
}

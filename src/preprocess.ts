import type { Normalization } from './types';

export const MODEL_INPUT_SIZE = 256 as const;

export interface PreprocessResult {
  tensor: Float32Array;
  dims: [1, 3, 256, 256];
  sourceWidth: number;
  sourceHeight: number;
}

export function preprocess(
  source: HTMLCanvasElement,
  normalization: Normalization,
): PreprocessResult {
  const SIZE = MODEL_INPUT_SIZE;
  const off = document.createElement('canvas');
  off.width = SIZE;
  off.height = SIZE;
  const ctx = off.getContext('2d');
  if (!ctx) throw new Error('preprocess: could not get 2D context');
  // Bilinear resize to 256×256. Aspect ratio is intentionally not preserved (the model expects this).
  ctx.drawImage(source, 0, 0, SIZE, SIZE);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

  const tensor = new Float32Array(3 * SIZE * SIZE);
  const plane = SIZE * SIZE;
  const div = normalization === 'minus-one-one' ? 127.5 : 255;
  const sub = normalization === 'minus-one-one' ? 1 : 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    // data is RGBA HWC uint8; tensor is RGB CHW float32.
    tensor[p] = data[i]! / div - sub;
    tensor[p + plane] = data[i + 1]! / div - sub;
    tensor[p + 2 * plane] = data[i + 2]! / div - sub;
  }

  return {
    tensor,
    dims: [1, 3, SIZE, SIZE],
    sourceWidth: source.width,
    sourceHeight: source.height,
  };
}

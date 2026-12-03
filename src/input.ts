import { InvalidInputError } from './errors';
import type { ScanInput } from './types';

export async function coerceToCanvas(input: ScanInput): Promise<HTMLCanvasElement> {
  if (input instanceof HTMLCanvasElement) {
    if (input.width === 0 || input.height === 0) {
      throw new InvalidInputError('HTMLCanvasElement', 'HTMLCanvasElement has zero dimensions.');
    }
    return input;
  }

  if (input instanceof HTMLImageElement) {
    if (input.naturalWidth === 0 || input.naturalHeight === 0) {
      // Not decoded yet. Force it now.
      try {
        await input.decode();
      } catch (cause) {
        throw new InvalidInputError(
          'HTMLImageElement',
          `HTMLImageElement could not be decoded (src: ${input.currentSrc || input.src || 'empty'}).`,
          cause,
        );
      }
    }
    return drawToFreshCanvas(input, input.naturalWidth, input.naturalHeight);
  }

  if (input instanceof HTMLVideoElement) {
    return drawToFreshCanvas(input, input.videoWidth, input.videoHeight);
  }

  if (typeof ImageBitmap !== 'undefined' && input instanceof ImageBitmap) {
    return drawToFreshCanvas(input, input.width, input.height);
  }

  if (input instanceof ImageData) {
    const c = document.createElement('canvas');
    c.width = input.width;
    c.height = input.height;
    const ctx = c.getContext('2d');
    if (!ctx) throw new InvalidInputError('canvas', 'Could not obtain a 2D canvas context.');
    ctx.putImageData(input, 0, 0);
    return c;
  }

  if (input instanceof Blob) {
    // Covers File too (File extends Blob).
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(input);
    } catch (cause) {
      throw new InvalidInputError(
        'Blob',
        `Blob of type "${input.type || 'unknown'}" could not be decoded as an image.`,
        cause,
      );
    }
    try {
      return drawToFreshCanvas(bitmap, bitmap.width, bitmap.height);
    } finally {
      bitmap.close();
    }
  }

  const typeName =
    typeof input === 'object' && input !== null
      ? ((input as { constructor?: { name?: string } }).constructor?.name ?? 'object')
      : typeof input;
  throw new InvalidInputError(typeName);
}

function drawToFreshCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
): HTMLCanvasElement {
  if (width === 0 || height === 0) {
    throw new InvalidInputError(
      'source',
      `Source has zero dimensions (${width}×${height}): the image failed to decode or the video has no frame yet.`,
    );
  }
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) throw new InvalidInputError('canvas', 'Could not obtain a 2D canvas context.');
  ctx.drawImage(source, 0, 0);
  return c;
}

import type { OutputFormat } from './types';

export function convertOutput(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
): HTMLCanvasElement | ImageData | string {
  switch (format) {
    case 'canvas':
      return canvas;
    case 'imagedata': {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('convertOutput: canvas has no 2D context');
      return ctx.getImageData(0, 0, canvas.width, canvas.height);
    }
    case 'dataurl':
      return canvas.toDataURL('image/png');
  }
}

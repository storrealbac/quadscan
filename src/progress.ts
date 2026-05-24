import type { ProgressEvent } from './types';

export type ProgressCallback = (event: ProgressEvent) => void;

export function emitProgress(cb: ProgressCallback | undefined, event: ProgressEvent): void {
  if (cb === undefined) return;
  try {
    cb(event);
  } catch {
    // Swallow: user-supplied callback must never break the scan pipeline.
  }
}

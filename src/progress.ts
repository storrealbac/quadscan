import type { ProgressEvent } from './types';

export type ProgressCallback = (event: ProgressEvent) => void;

export function emitProgressIgnoringThrows(
  cb: ProgressCallback | undefined,
  event: ProgressEvent,
): void {
  if (cb === undefined) return;
  try {
    cb(event);
  } catch {}
}

/**
 * Base class for all errors thrown by quadscan. Carries a stable `code` for
 * machine handling and an optional `cause` chain for the underlying error.
 *
 * "No document detected" is **not** an error. It comes back as
 * `{ success: false, message }` in the {@link ScanResult}. QuadscanError is
 * reserved for situations that require code path branching by the caller
 * (model fetch failure, malformed input, degenerate geometry).
 */
export class QuadscanError extends Error {
  override readonly name: string = 'QuadscanError';
  readonly code: string;
  override readonly cause?: unknown;

  constructor(message: string, code: string, cause?: unknown) {
    super(message);
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

/**
 * Thrown when the model `.onnx` could not be fetched, parsed, or compiled.
 * Inspect `code === 'MODEL_LOAD_FAILED'`, `cause` (the underlying fetch
 * error if any), and the message (which always includes the URL).
 */
export class ModelLoadError extends QuadscanError {
  override readonly name = 'ModelLoadError';

  constructor(url: string, status?: number, cause?: unknown) {
    const statusPart = status !== undefined ? ` (HTTP ${status})` : '';
    super(
      `Could not fetch model from ${url}${statusPart}. Check the URL, the host CORS headers, or pre-bundle the .onnx as a static asset.`,
      'MODEL_LOAD_FAILED',
      cause,
    );
  }
}

/**
 * Thrown when an input passed to `scan` / `extract` is not one of the
 * supported types or is malformed (e.g. a corners object missing fields).
 */
export class InvalidInputError extends QuadscanError {
  override readonly name = 'InvalidInputError';

  constructor(receivedType: string) {
    super(
      `Expected an HTMLImageElement, HTMLCanvasElement, HTMLVideoElement, ImageBitmap, ImageData, Blob, or File. Got: ${receivedType}.`,
      'INVALID_INPUT',
    );
  }
}

/**
 * Thrown when the four detected (or supplied) corners cannot form a valid
 * convex quadrilateral. Typically this means the document is rotated more
 * than ~45° (the geometric reorder fails) or the corners are collinear.
 *
 * In v1 this is a relatively rare runtime condition; if it happens often
 * in your data, you likely want to detect orientation upstream or
 * implement a more robust assignment algorithm (Hungarian) as a wrapper.
 */
export class DegenerateQuadError extends QuadscanError {
  override readonly name = 'DegenerateQuadError';

  constructor(message: string) {
    super(message, 'DEGENERATE_QUAD');
  }
}

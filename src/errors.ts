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

  constructor(url: string, status?: number, cause?: unknown, stage: 'fetch' | 'compile' = 'fetch') {
    const statusPart = status !== undefined ? ` (HTTP ${status})` : '';
    super(
      stage === 'fetch'
        ? `Could not fetch model from ${url}${statusPart}. Check the URL, the host CORS headers, or pre-bundle the .onnx as a static asset.`
        : `Could not compile model from ${url}: ${cause instanceof Error ? cause.message : String(cause)}. Check that the URL serves the .onnx file and that \`wasmPaths\` serves the ORT runtime.`,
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

  constructor(receivedType: string, message?: string, cause?: unknown) {
    super(
      message ??
        `Expected an HTMLImageElement, HTMLCanvasElement, HTMLVideoElement, ImageBitmap, ImageData, Blob, or File. Got: ${receivedType}.`,
      'INVALID_INPUT',
      cause,
    );
  }
}

/**
 * Thrown by `extract` when the supplied corners, walked TL → TR → BR → BL,
 * don't form a convex quadrilateral (crossed, concave, collinear or
 * coincident corners). `scan` never throws it: detected corners that don't
 * form a convex quad come back as `{ success: false }`.
 */
export class DegenerateQuadError extends QuadscanError {
  override readonly name = 'DegenerateQuadError';

  constructor(message: string) {
    super(message, 'DEGENERATE_QUAD');
  }
}

import { decodeCorners } from './decode';
import { DegenerateQuadError, InvalidInputError } from './errors';
import { runInference } from './inference';
import { coerceToCanvas } from './input';
import { convertOutput } from './output';
import { preprocess } from './preprocess';
import { emitProgress } from './progress';
import { isConvexQuad, reorderTLTRBRBL } from './reorder';
import { type LoadedSession, loadSession } from './session';
import type {
  CornerPointInput,
  CornerPoints,
  CornerPointsInput,
  QuadscanOptions,
  ScanInput,
  ScanOptions,
  ScanResult,
  Timing,
} from './types';
import { warp } from './warp';

const DEFAULT_MAX_OUTPUT_DIM = 2048;
const DEFAULT_MIN_CONFIDENCE = 0.1;

/**
 * Document corner detector and perspective warp. Wraps a DocAligner ONNX
 * model (LCNet-100 by default; FastViT-T8 opt-in via `{ model: 'fastvit' }`)
 * via `onnxruntime-web`.
 *
 * Two ways to use it:
 *
 * 1. **Static singleton.** `Quadscan.scan(image)` / `Quadscan.extract(image, corners)`.
 *    The library lazily creates one internal instance the first time you call
 *    either. Good for one-off scans. Release it with `Quadscan.disposeShared()`.
 *
 * 2. **Instance.** `new Quadscan(opts)` then `.scan()` / `.extract()`.
 *    The constructor's options (model, modelUrl, executionProviders) apply for
 *    the lifetime of that instance. Use this when you scan many images and
 *    want to keep the ORT session hot. Call `.dispose()` or use `using` syntax
 *    when finished to release memory.
 *
 * @example One-off
 * ```ts
 * import { Quadscan } from 'quadscan';
 * const r = await Quadscan.scan(file, { mode: 'extract' });
 * console.log(r); // { success, corners, output: HTMLCanvasElement, ... }
 * ```
 *
 * @example Warm instance
 * ```ts
 * const q = new Quadscan({ model: 'fastvit' });
 * await q.initialize();
 * for (const img of images) await q.scan(img, { mode: 'extract' });
 * q.dispose();
 * ```
 */
export class Quadscan {
  readonly #opts: QuadscanOptions;
  #slot: SessionSlot | null = null;

  /**
   * @param options Options that apply for the lifetime of this instance.
   *   `model` picks a built-in preset (`'lcnet'` default, `'fastvit'` opt-in).
   *   `modelUrl` overrides the model URL entirely. `executionProviders`
   *   chooses which ORT EPs to use (default `['wasm']`).
   *   `wasmPaths` overrides where ORT looks for its `.wasm` runtimes.
   */
  constructor(options: QuadscanOptions = {}) {
    this.#opts = { ...options };
  }

  /**
   * Eagerly download the model and create the ORT InferenceSession. Optional;
   * `scan()` and `extract()` will do this on first call if you skip it.
   * Useful when you want to amortize the load cost up front (e.g. during app
   * startup, while a UI shows a loading indicator).
   */
  async initialize(): Promise<void> {
    const slot = this.#acquire();
    try {
      await this.#waitLoaded(slot);
    } finally {
      this.#releaseUse(slot);
    }
  }

  /**
   * Detect the four corners of a document in `input` and optionally warp it
   * to an axis-aligned rectangle.
   *
   * - `mode: 'detect'` (default) returns corners only; `output` is `null`.
   * - `mode: 'extract'` also returns the warped image in `output` according
   *   to the requested format (`canvas` | `imagedata` | `dataurl`).
   *
   * Detection failures (no document found, or detected corners that don't
   * form a convex quad) come back as `{ success: false, message }`. System
   * failures throw (`ModelLoadError`, `InvalidInputError`, native `AbortError`).
   *
   * @param input An `HTMLImageElement | HTMLCanvasElement | HTMLVideoElement |
   *   ImageBitmap | ImageData | Blob | File`.
   * @param options Per-call options (mode, output format, cancellation,
   *   progress, debug, confidence floor, max output size).
   * @returns A {@link ScanResult}. Check `result.success` before reading
   *   `corners` or `output`.
   * @throws ModelLoadError on fetch, parse, or compile failure.
   * @throws InvalidInputError if `input` is none of the supported types.
   * @throws DOMException('AbortError') if `options.signal` was aborted.
   */
  async scan(input: ScanInput, callerOptions: ScanOptions = {}): Promise<ScanResult> {
    // Snapshot: the caller may reuse and mutate the object for the next scan.
    // Read each field explicitly so getters (e.g. on a class instance) count.
    const options: ScanSnapshot = {
      mode: callerOptions.mode,
      output: callerOptions.output,
      maxOutputDimension: callerOptions.maxOutputDimension,
      minDetectionConfidence: callerOptions.minDetectionConfidence,
      signal: callerOptions.signal,
      onProgress: callerOptions.onProgress,
      debug: callerOptions.debug,
    };
    const mode = options.mode ?? 'detect';
    const outputFormat = options.output ?? 'canvas';
    const maxDim = validateMaxDim(options.maxOutputDimension);
    const minConf = options.minDetectionConfidence ?? DEFAULT_MIN_CONFIDENCE;
    if (!(minConf >= 0 && minConf <= 1)) {
      throw new InvalidInputError(
        'minDetectionConfidence',
        `minDetectionConfidence must be a number in [0, 1] (got ${minConf}).`,
      );
    }
    throwIfAborted(options.signal);

    const slot = this.#acquire();
    try {
      const loaded = await this.#waitLoaded(slot, options.onProgress, options.signal);
      return await this.#detect(loaded, input, options, mode, outputFormat, maxDim, minConf);
    } finally {
      this.#releaseUse(slot);
    }
  }

  async #detect(
    loaded: LoadedSession,
    input: ScanInput,
    options: ScanSnapshot,
    mode: NonNullable<ScanOptions['mode']>,
    outputFormat: NonNullable<ScanOptions['output']>,
    maxDim: number,
    minConf: number,
  ): Promise<ScanResult> {
    const { signal, onProgress } = options;
    const timings: Timing[] = [];
    throwIfAborted(signal);

    const t0 = performance.now();
    const canvas = await coerceToCanvas(input);
    emitProgress(onProgress, { phase: 'preprocess' });
    const { tensor, dims, sourceWidth, sourceHeight } = preprocess(canvas, loaded.normalization);
    timings.push({ step: 'preprocess', ms: performance.now() - t0 });
    throwIfAborted(signal);

    const t1 = performance.now();
    emitProgress(onProgress, { phase: 'inference' });
    const output = await runInference(loaded.session, tensor, dims);
    timings.push({ step: 'inference', ms: performance.now() - t1 });
    throwIfAborted(signal);

    const t2 = performance.now();
    emitProgress(onProgress, { phase: 'decode' });
    const raw = decodeCorners(output.data, sourceWidth, sourceHeight, minConf);
    timings.push({ step: 'decode', ms: performance.now() - t2 });

    const noDocument = (message: string): ScanResult => ({
      success: false,
      message,
      confidence: null,
      output: null,
      corners: null,
      timings,
      debug: options.debug ? { heatmap: output.data, rawCorners: raw ?? [] } : null,
    });

    if (raw === null) {
      return noDocument(`No document detected (peak confidence below threshold ${minConf}).`);
    }

    const t3 = performance.now();
    let corners: CornerPoints;
    try {
      corners = reorderTLTRBRBL(raw);
    } catch (err) {
      if (!(err instanceof DegenerateQuadError)) throw err;
      timings.push({ step: 'reorder', ms: performance.now() - t3 });
      return noDocument('No document detected (the detected corners do not form a convex quad).');
    }
    timings.push({ step: 'reorder', ms: performance.now() - t3 });
    const minCornerConf = Math.min(
      corners.topLeft.confidence,
      corners.topRight.confidence,
      corners.bottomRight.confidence,
      corners.bottomLeft.confidence,
    );

    let renderedOutput: ScanResult['output'] = null;
    if (mode === 'extract') {
      throwIfAborted(signal);
      const t4 = performance.now();
      emitProgress(onProgress, { phase: 'warp' });
      const warped = warp(canvas, corners, maxDim);
      timings.push({ step: 'warp', ms: performance.now() - t4 });
      renderedOutput = convertOutput(warped, outputFormat);
    }

    return {
      success: true,
      message: 'OK',
      confidence: minCornerConf,
      output: renderedOutput,
      corners,
      timings,
      debug: options.debug ? { heatmap: output.data, rawCorners: raw } : null,
    };
  }

  /**
   * Perspective-warp `input` using the supplied `corners`, skipping detection.
   * Use this when corners come from elsewhere (user adjustment, prior scan,
   * another detector).
   *
   * Each corner needs `{ x, y }` in source-image pixel coordinates; `confidence`
   * is optional and defaults to 1.
   *
   * @throws InvalidInputError if `corners` is missing required fields or
   *   `input` is not a supported type.
   * @throws DegenerateQuadError if TL → TR → BR → BL is not a convex quad
   *   (crossed, concave, collinear or coincident corners).
   */
  async extract(
    input: ScanInput,
    corners: CornerPointsInput,
    options: Pick<ScanOptions, 'output' | 'maxOutputDimension'> = {},
  ): Promise<ScanResult> {
    const filled = validateAndFillCorners(corners);
    if (!isConvexQuad(filled)) {
      throw new DegenerateQuadError(
        'corners: topLeft → topRight → bottomRight → bottomLeft must form a convex quadrilateral.',
      );
    }
    const maxDim = validateMaxDim(options.maxOutputDimension);
    const canvas = await coerceToCanvas(input);
    const outputFormat = options.output ?? 'canvas';
    const t = performance.now();
    const warped = warp(canvas, filled, maxDim);
    const ms = performance.now() - t;
    return {
      success: true,
      message: 'OK',
      confidence: Math.min(
        filled.topLeft.confidence,
        filled.topRight.confidence,
        filled.bottomRight.confidence,
        filled.bottomLeft.confidence,
      ),
      output: convertOutput(warped, outputFormat),
      corners: filled,
      timings: [{ step: 'warp', ms }],
      debug: null,
    };
  }

  /**
   * Release the ORT InferenceSession and its WASM memory. Subsequent
   * `scan()` calls will re-initialize on next use. Idempotent.
   *
   * Scans already running finish on the old session, which is released when
   * the last one returns. A model download nobody waits for any more is
   * cancelled.
   */
  dispose(): void {
    const slot = this.#slot;
    if (!slot) return;
    this.#slot = null;
    slot.retired = true;
    this.#releaseUse(slot, 0);
  }

  /** Allows `using q = new Quadscan()` to auto-dispose at scope exit. */
  [Symbol.dispose](): void {
    this.dispose();
  }

  // ───────────────────────────────────────────────────────────────────
  // Static singleton convenience methods
  // ───────────────────────────────────────────────────────────────────

  static #shared: Quadscan | null = null;

  static #getShared(): Quadscan {
    if (!Quadscan.#shared) Quadscan.#shared = new Quadscan();
    return Quadscan.#shared;
  }

  /**
   * One-shot detection via the internal singleton. Lazily creates an instance
   * with default options on first call. Same semantics as the instance method.
   * Release with {@link Quadscan.disposeShared} when you're done.
   */
  static scan(input: ScanInput, options?: ScanOptions): Promise<ScanResult> {
    return Quadscan.#getShared().scan(input, options ?? {});
  }

  /**
   * One-shot warp via the internal singleton. Does not invoke the model
   * (the singleton's session is not initialized by this call alone).
   */
  static extract(
    input: ScanInput,
    corners: CornerPointsInput,
    options?: Pick<ScanOptions, 'output' | 'maxOutputDimension'>,
  ): Promise<ScanResult> {
    return Quadscan.#getShared().extract(input, corners, options ?? {});
  }

  /**
   * Release the shared singleton's InferenceSession and forget it.
   * The next `Quadscan.scan` / `Quadscan.extract` will lazily create a new
   * singleton. Idempotent.
   */
  static disposeShared(): void {
    if (Quadscan.#shared) {
      Quadscan.#shared.dispose();
      Quadscan.#shared = null;
    }
  }

  #acquire(): SessionSlot {
    let slot = this.#slot;
    if (!slot) {
      const controller = new AbortController();
      const listeners: SessionSlot['listeners'] = new Set();
      const created: SessionSlot = {
        controller,
        listeners,
        loaded: null,
        retired: false,
        users: 0,
        promise: loadSession(
          this.#opts,
          (event) => {
            for (const listener of listeners) emitProgress(listener, event);
          },
          controller.signal,
        ).then(
          (loaded) => {
            if (controller.signal.aborted) {
              void loaded.session.release();
              throw new DOMException('Aborted', 'AbortError');
            }
            created.loaded = loaded;
            return loaded;
          },
          (err: unknown) => {
            if (this.#slot === created) this.#slot = null;
            throw err;
          },
        ),
      };
      created.promise.catch(() => {});
      this.#slot = created;
      slot = created;
    }
    slot.users++;
    return slot;
  }

  async #waitLoaded(
    slot: SessionSlot,
    onProgress?: ScanOptions['onProgress'],
    signal?: AbortSignal,
  ): Promise<LoadedSession> {
    if (slot.loaded) return slot.loaded;
    if (onProgress) slot.listeners.add(onProgress);
    try {
      return await raceAbort(slot.promise, signal);
    } finally {
      if (onProgress) slot.listeners.delete(onProgress);
    }
  }

  #releaseUse(slot: SessionSlot, count = 1): void {
    slot.users -= count;
    if (slot.users > 0) return;
    if (slot.loaded) {
      if (slot.retired) {
        void slot.loaded.session.release();
        slot.loaded = null;
      }
      return;
    }
    slot.controller.abort();
    if (this.#slot === slot) this.#slot = null;
  }
}

type ScanSnapshot = { [K in keyof ScanOptions]-?: ScanOptions[K] | undefined };

/**
 * One model load and the session it produces. `users` counts the calls that
 * wait for or run on it; a retired slot (after `dispose()`) is released when
 * the last of them returns, and a load nobody waits for is aborted.
 */
interface SessionSlot {
  controller: AbortController;
  listeners: Set<NonNullable<ScanOptions['onProgress']>>;
  loaded: LoadedSession | null;
  promise: Promise<LoadedSession>;
  retired: boolean;
  users: number;
}

function raceAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

function validateMaxDim(value: number | undefined): number {
  const maxDim = value ?? DEFAULT_MAX_OUTPUT_DIM;
  if (!(Number.isFinite(maxDim) && maxDim >= 2)) {
    throw new InvalidInputError(
      'maxOutputDimension',
      `maxOutputDimension must be a finite number of at least 2 (got ${maxDim}).`,
    );
  }
  return Math.floor(maxDim);
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
}

const CORNER_KEYS = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;

function validateAndFillCorners(corners: CornerPointsInput): CornerPoints {
  if (!corners || typeof corners !== 'object') {
    const got = corners === null ? 'null' : typeof corners;
    throw new InvalidInputError(
      got,
      `corners must be an object with topLeft, topRight, bottomRight and bottomLeft (got ${got}).`,
    );
  }
  // Cast via unknown so we can probe for missing/undefined sub-keys at runtime
  // even though the static type guarantees them.
  const bag = corners as unknown as Record<string, CornerPointInput | undefined>;
  for (const key of CORNER_KEYS) {
    const c = bag[key];
    if (!c || typeof c !== 'object') {
      throw new InvalidInputError(
        `corners.${key}`,
        `corners.${key}: missing or not an object (expected { x, y, confidence? }).`,
      );
    }
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) {
      throw new InvalidInputError(
        `corners.${key}`,
        `corners.${key}: x and y must be finite numbers (got x=${String(c.x)}, y=${String(c.y)}).`,
      );
    }
    if (c.confidence !== undefined && !(c.confidence >= 0 && c.confidence <= 1)) {
      throw new InvalidInputError(
        `corners.${key}`,
        `corners.${key}: confidence must be a number in [0, 1] (got ${String(c.confidence)}).`,
      );
    }
  }
  return {
    topLeft: {
      x: corners.topLeft.x,
      y: corners.topLeft.y,
      confidence: corners.topLeft.confidence ?? 1,
    },
    topRight: {
      x: corners.topRight.x,
      y: corners.topRight.y,
      confidence: corners.topRight.confidence ?? 1,
    },
    bottomRight: {
      x: corners.bottomRight.x,
      y: corners.bottomRight.y,
      confidence: corners.bottomRight.confidence ?? 1,
    },
    bottomLeft: {
      x: corners.bottomLeft.x,
      y: corners.bottomLeft.y,
      confidence: corners.bottomLeft.confidence ?? 1,
    },
  };
}

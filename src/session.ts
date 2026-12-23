import { ModelLoadError } from './errors';
import { type ProgressCallback, emitProgressIgnoringThrows } from './progress';
import type { Normalization, QuadscanOptions } from './types';

declare const __QUADSCAN_VERSION__: string | undefined;
export const PKG_VERSION: string =
  typeof __QUADSCAN_VERSION__ !== 'undefined' ? __QUADSCAN_VERSION__ : 'latest';

const MODEL_FILES = {
  lcnet: { path: 'models/lcnet100_h_e_bifpn_256_fp32.onnx', publishedIn: 'npm-tarball' },
  fastvit: { path: 'models/fastvit_t8_h_e_bifpn_256_fp32.onnx', publishedIn: 'github-tag' },
} as const;
const GH_REPO = 'storrealbac/quadscan';

// `onnxruntime-web` looks for its WASM files next to its own module URL, which
// 404s under bundlers (vite serves the JS from `/node_modules/.vite/deps/...`
// but the .wasm files live elsewhere).
function jsdelivrWasmPathsFor(ortVersion: string): string {
  return `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ortVersion}/dist/`;
}

export function resolveModelUrl(opts: QuadscanOptions): string {
  if (opts.modelUrl) return opts.modelUrl;
  const preset = opts.model ?? 'lcnet';
  const { path, publishedIn } = MODEL_FILES[preset];
  if (publishedIn === 'npm-tarball') {
    return `https://cdn.jsdelivr.net/npm/quadscan@${PKG_VERSION}/${path}`;
  }
  return `https://cdn.jsdelivr.net/gh/${GH_REPO}@v${PKG_VERSION}/${path}`;
}

export function resolveNormalization(url: string, opts: QuadscanOptions): Normalization {
  if (opts.normalization) return opts.normalization;
  if (/fastvit/i.test(url)) return 'minus-one-one';
  return 'zero-one';
}

export interface LoadedSession {
  session: import('onnxruntime-web/wasm').InferenceSession;
  normalization: Normalization;
  modelUrl: string;
}

export async function loadSession(
  opts: QuadscanOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<LoadedSession> {
  const url = resolveModelUrl(opts);
  const normalization = resolveNormalization(url, opts);

  let response: Response;
  try {
    response = await fetch(url, signal !== undefined ? { signal } : {});
  } catch (cause) {
    throw abortOr(cause, () => new ModelLoadError(url, undefined, cause));
  }
  if (!response.ok) {
    throw new ModelLoadError(url, response.status);
  }

  let buffer: Uint8Array;
  try {
    buffer = await readBody(response, onProgress);
  } catch (cause) {
    throw abortOr(cause, () => new ModelLoadError(url, undefined, cause));
  }
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  emitProgressIgnoringThrows(onProgress, { phase: 'model-compile' });
  let session: LoadedSession['session'];
  try {
    const ort = await import('onnxruntime-web/wasm');
    // ORT imports its `.mjs` loader relative to the script it runs from, so a
    // relative `wasmPaths` would resolve against the CDN for the <script> build.
    ort.env.wasm.wasmPaths =
      opts.wasmPaths !== undefined
        ? new URL(opts.wasmPaths, document.baseURI).href
        : jsdelivrWasmPathsFor(ort.env.versions.web ?? ort.env.versions.common);
    session = await ort.InferenceSession.create(buffer, {
      executionProviders: opts.executionProviders ?? ['wasm'],
      graphOptimizationLevel: 'all',
    });
  } catch (cause) {
    throw new ModelLoadError(url, undefined, cause, 'compile');
  }

  return { session, normalization, modelUrl: url };
}

function abortOr(cause: unknown, wrap: () => Error): unknown {
  return cause instanceof DOMException && cause.name === 'AbortError' ? cause : wrap();
}

async function readBody(response: Response, onProgress?: ProgressCallback): Promise<Uint8Array> {
  const totalHeader = response.headers.get('content-length');
  const total = totalHeader ? Number(totalHeader) : 0;
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  if (response.body) {
    const reader = response.body.getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.length;
        emitProgressIgnoringThrows(onProgress, {
          phase: 'model-download',
          loaded,
          total: total || loaded,
        });
      }
    }
  } else {
    const buf = new Uint8Array(await response.arrayBuffer());
    chunks.push(buf);
    loaded = buf.length;
    emitProgressIgnoringThrows(onProgress, { phase: 'model-download', loaded, total: loaded });
  }

  const buffer = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    buffer.set(c, offset);
    offset += c.length;
  }

  return buffer;
}

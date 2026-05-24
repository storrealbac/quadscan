export interface Point {
  x: number;
  y: number;
}

export interface CornerPoint extends Point {
  confidence: number;
}

export interface CornerPoints {
  topLeft: CornerPoint;
  topRight: CornerPoint;
  bottomRight: CornerPoint;
  bottomLeft: CornerPoint;
}

/** Input shape for `Quadscan.extract`. `confidence` is optional and defaults to 1. */
export type CornerPointInput = Point & { confidence?: number };
export interface CornerPointsInput {
  topLeft: CornerPointInput;
  topRight: CornerPointInput;
  bottomRight: CornerPointInput;
  bottomLeft: CornerPointInput;
}

export interface Timing {
  step: 'preprocess' | 'inference' | 'decode' | 'reorder' | 'warp' | 'output';
  ms: number;
}

export interface DebugInfo {
  heatmap?: Float32Array;
  rawCorners?: CornerPoint[];
}

export type OutputFormat = 'canvas' | 'imagedata' | 'dataurl';
export type ScanMode = 'detect' | 'extract';
export type ExecutionProvider = 'webgpu' | 'wasm';
export type ModelPreset = 'lcnet' | 'fastvit';
export type Normalization = 'zero-one' | 'minus-one-one';

export interface QuadscanOptions {
  model?: ModelPreset;
  modelUrl?: string;
  normalization?: Normalization;
  executionProviders?: ExecutionProvider[];
  wasmPaths?: string;
}

export type ScanInput =
  | HTMLImageElement
  | HTMLCanvasElement
  | HTMLVideoElement
  | ImageBitmap
  | ImageData
  | Blob
  | File;

export type ProgressEvent =
  | { phase: 'model-download'; loaded: number; total: number }
  | { phase: 'model-compile' }
  | { phase: 'preprocess' }
  | { phase: 'inference' }
  | { phase: 'decode' }
  | { phase: 'warp' };

export interface ScanOptions {
  mode?: ScanMode;
  output?: OutputFormat;
  maxOutputDimension?: number;
  minDetectionConfidence?: number;
  signal?: AbortSignal;
  onProgress?: (event: ProgressEvent) => void;
  debug?: boolean;
}

export interface ScanResult {
  success: boolean;
  message: string;
  confidence: number | null;
  output: HTMLCanvasElement | ImageData | string | null;
  corners: CornerPoints | null;
  timings: Timing[];
  debug: DebugInfo | null;
}

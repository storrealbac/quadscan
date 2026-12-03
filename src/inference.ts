import { QuadscanError } from './errors';

export interface InferenceOutput {
  data: Float32Array;
  dims: readonly number[];
}

export async function runInference(
  session: import('onnxruntime-web/wasm').InferenceSession,
  inputTensor: Float32Array,
  dims: readonly number[],
): Promise<InferenceOutput> {
  const ort = await import('onnxruntime-web/wasm');
  const tensor = new ort.Tensor('float32', inputTensor, dims as number[]);
  const out = await session.run({ img: tensor });
  const heatmap = out.heatmap;
  if (!heatmap) {
    throw new QuadscanError(
      `Model output missing expected "heatmap" tensor. Got: [${Object.keys(out).join(', ')}].`,
      'UNSUPPORTED_MODEL',
    );
  }
  return {
    data: heatmap.data as Float32Array,
    dims: heatmap.dims,
  };
}

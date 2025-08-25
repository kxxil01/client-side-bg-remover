import * as Comlink from 'comlink';
import * as ort from 'onnxruntime-web';
import { MODELS, type ModelId, type ModelConfig } from './models';

// Let ORT/bundler resolve the correct JSEP wasm assets.
// Configure threads only when cross-origin isolation is enabled.
try {
  const hwc = (self.navigator as any)?.hardwareConcurrency || 4;
  // Use 1 thread unless cross-origin isolated is enabled.
  (ort.env.wasm as any).numThreads = (typeof crossOriginIsolated !== 'undefined' && (crossOriginIsolated as any))
    ? Math.min(4, Math.max(1, hwc))
    : 1;
} catch {}

type MaskResult = { mask: Uint8ClampedArray; width: number; height: number };

const sessions: Partial<Record<ModelId, ort.InferenceSession>> = {};

async function getSession(id: ModelId): Promise<ort.InferenceSession> {
  if (sessions[id]) return sessions[id]!;
  const cfg: ModelConfig = MODELS[id];
  // Use WASM for widest operator coverage and stability in dev
  const providers: ort.InferenceSession.CreateOptions['executionProviders'] = ['wasm'];
  try {
    // Attempt to create session
    const session = await ort.InferenceSession.create(cfg.path, { executionProviders: providers });
    sessions[id] = session;
    return session;
  } catch (e) {
    // Retry with wasm only as last resort
    const session = await ort.InferenceSession.create(cfg.path, { executionProviders: ['wasm'] });
    sessions[id] = session;
    return session;
  }
}

function preprocessToTensor(bmp: ImageBitmap, cfg: ModelConfig): { tensor: ort.Tensor; outW: number; outH: number } {
  const [ih, iw] = cfg.inputSize;
  const canvas = new OffscreenCanvas(iw, ih);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, iw, ih);
  const imgData = ctx.getImageData(0, 0, iw, ih).data;

  // Convert to Float32 and normalize per config
  const size = iw * ih;
  const float = new Float32Array(size * 3);
  for (let i = 0; i < size; i++) {
    const r = imgData[i * 4] / 255;
    const g = imgData[i * 4 + 1] / 255;
    const b = imgData[i * 4 + 2] / 255;
    let rn = r, gn = g, bn = b;
    if (cfg.normalize === 'imagenet') {
      rn = (r - 0.485) / 0.229;
      gn = (g - 0.456) / 0.224;
      bn = (b - 0.406) / 0.225;
    } else if (cfg.normalize === 'minusOneToOne') {
      rn = (r - 0.5) / 0.5; gn = (g - 0.5) / 0.5; bn = (b - 0.5) / 0.5;
    } else {
      // zeroOne already scaled
    }
    // NCHW layout
    float[i] = rn;               // R channel plane
    float[i + size] = gn;        // G channel plane
    float[i + size * 2] = bn;    // B channel plane
  }

  const tensor = new ort.Tensor('float32', float, [1, 3, ih, iw]);
  return { tensor, outW: iw, outH: ih };
}

function postprocessMask(output: ort.Tensor | any): MaskResult {
  // Output could be Float32Array or a map of outputs; find first tensor
  let data: Float32Array | null = null;
  let dims: number[] = [];
  if (output instanceof ort.Tensor) {
    data = output.data as Float32Array;
    dims = output.dims;
  } else if (typeof output === 'object') {
    const first = Object.values(output)[0] as ort.Tensor;
    data = first.data as Float32Array;
    dims = first.dims;
  } else {
    throw new Error('Unknown output type');
  }

  const [n, c, h, w] = dims.length === 4 ? dims : [1, 1, dims[dims.length-2], dims[dims.length-1]];
  const size = w * h;
  const mask = new Uint8ClampedArray(size);
  // Some models output probabilities not strictly 0..1 but still bounded
  for (let i = 0; i < size; i++) {
    const v = data[i];
    const clamped = Math.max(0, Math.min(1, v));
    mask[i] = Math.round(clamped * 255);
  }
  return { mask, width: w, height: h };
}

async function segment(bmp: ImageBitmap, modelId: ModelId): Promise<MaskResult> {
  const session = await getSession(modelId);
  const cfg = MODELS[modelId];
  const { tensor, outW, outH } = preprocessToTensor(bmp, cfg);
  const feeds: Record<string, ort.Tensor> = {};
  const inputName = session.inputNames[0];
  feeds[inputName] = tensor;
  const output = await session.run(feeds);
  const res = postprocessMask(output);
  return res;
}

const api = {
  ensureModelLoaded: async (id: ModelId) => { await getSession(id); },
  segment,
};

export type SegmentorWorkerApi = typeof api;

Comlink.expose(api);

export type ModelId = 'u2netp' | 'rmbg14' | 'u2net';

export type ModelConfig = {
  id: ModelId;
  name: string;
  path: string; // public path
  inputSize: [number, number]; // [H, W]
  layout: 'NCHW' | 'NHWC';
  normalize: 'imagenet' | 'zeroOne' | 'minusOneToOne';
  outputName?: string; // optional explicit output name
};

export const MODELS: Record<ModelId, ModelConfig> = {
  u2netp: {
    id: 'u2netp',
    name: 'U2Netp (fast, small)',
    path: '/models/u2netp.onnx',
    inputSize: [320, 320],
    layout: 'NCHW',
    normalize: 'imagenet',
  },
  rmbg14: {
    id: 'rmbg14',
    name: 'RMBG-1.4 (better quality)',
    path: '/models/rmbg-1.4.onnx',
    inputSize: [1024, 1024],
    layout: 'NCHW',
    normalize: 'minusOneToOne',
  },
  u2net: {
    id: 'u2net',
    name: 'U2Net (best, large download)',
    path: '/models/u2net.onnx',
    inputSize: [320, 320],
    layout: 'NCHW',
    normalize: 'imagenet',
  }
};

export const QUALITY_PRESETS = {
  fast: { label: 'Fast', modelId: 'u2netp' as const },
  better: { label: 'Better', modelId: 'rmbg14' as const },
  best: { label: 'Best', modelId: 'u2net' as const },
};


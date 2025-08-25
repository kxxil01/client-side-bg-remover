#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR=$(cd "$(dirname "$0")/.." && pwd)

mkdir -p "$ROOT_DIR/public/models" "$ROOT_DIR/public/ort"

echo "Downloading models…"
curl -fL --retry 3 --retry-delay 2 \
  -o "$ROOT_DIR/public/models/rmbg-1.4.onnx" \
  "https://huggingface.co/briaai/RMBG-1.4/resolve/main/onnx/model.onnx"

curl -fL --retry 3 --retry-delay 2 \
  -o "$ROOT_DIR/public/models/u2netp.onnx" \
  "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx"

# Optional: large model (~176MB)
curl -fL --retry 3 --retry-delay 2 \
  -o "$ROOT_DIR/public/models/u2net.onnx" \
  "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net.onnx"

echo "Downloading ONNX Runtime Web wasm assets…"
BASE="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist"
# JSEP loader (preferred, used by ORT >=1.18)
curl -fL -o "$ROOT_DIR/public/ort/ort-wasm-simd-threaded.jsep.mjs" "$BASE/ort-wasm-simd-threaded.jsep.mjs"
curl -fL -o "$ROOT_DIR/public/ort/ort-wasm-simd-threaded.jsep.wasm" "$BASE/ort-wasm-simd-threaded.jsep.wasm"
# Optional non-JSEP fallback; ignore if not present in this version
curl -fL -o "$ROOT_DIR/public/ort/ort-wasm-simd-threaded.wasm" "$BASE/ort-wasm-simd-threaded.wasm" || echo "(optional) ort-wasm-simd-threaded.wasm not available"

echo "Done. Models saved to public/models and ORT wasm to public/ort"

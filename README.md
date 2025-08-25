# Client‑Side Background Remover

Zero‑upload, browser‑only background removal with multiple model quality tiers and a polished, interactive UI. All processing stays on the client for privacy and speed.

## Stack
- Vite + React (TypeScript)
- onnxruntime‑web with WebGPU/WebGL/WASM backends
- Web Worker via Comlink
- Service Worker for offline caching

## Features
- Client‑only inference via `onnxruntime‑web` (WASM) — no server.
- Three quality tiers: Fast (U2Netp), Better (RMBG‑1.4), Best (U2Net).
- Edge controls: Feather, Edge Refine, and anti‑halo Decontaminate.
- Compare modes: Side‑by‑Side and Swipe (draggable before/after slider).
- Export: PNG/WebP (transparent) or JPEG (opaque) with quality control.
- PWA cache: app, models, and ORT assets cached for offline use after first load.

## Getting Started
You can use Bun, npm, pnpm, or yarn. Bun is recommended for speed.

### With Bun
1. Install Bun: https://bun.sh
2. Install deps: `bun install`
3. Download models + ORT WASM: `bun run models`
4. Dev server: `bun run dev` (port 5173)

Then open http://localhost:5173.

### With npm
1. `npm i`
2. `npm run models`
3. `npm run dev`

## Build
- `bun run build` (or `npm run build`)
- `bun run preview` to serve the build

## Model Sources & Licenses
- U2Net / U2Netp ONNX from rembg releases:
  - https://github.com/danielgatis/rembg/releases
- BRIA RMBG‑1.4 ONNX:
  - https://huggingface.co/briaai/RMBG-1.4

You are responsible for complying with each model’s license and attribution requirements. If your use is commercial, validate upstream terms before use.

## How It Works
- Client-only: runs ONNX Runtime Web in a Web Worker with the WASM backend.
- The worker returns an alpha matte; the main thread composites it to a transparent PNG/WebP/JPEG.
- Edges are smoothed with feathering and a focused contrast window (Edge refine). Decontaminate reduces white spill on hairlines.

## Configuration
- Model configs live in `src/worker/models.ts` (input size, normalization, paths).
- ORT JSEP wasm assets live under `public/ort/` (populated by `bun run models`).
- Add/replace models by dropping ONNX files into `public/models` and adding a config entry.

## Privacy
- 100% client-side: images never leave the browser; only model/runtime files are fetched.

## Caveats
- Large models (Better/Best) download once on first use, then are cached.
- “Best” (U2Net full) is heavy; try “Better” first for speed/quality balance.

## Attribution
If you use BRIA’s RMBG models, follow their attribution guidance. For U^2‑Net, retain attribution to the original authors as required by their license.

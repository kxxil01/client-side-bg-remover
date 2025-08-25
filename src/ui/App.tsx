import React, { useEffect, useMemo, useRef, useState } from 'react';
import { wrap } from 'comlink';
import type { SegmentorWorkerApi } from '../worker/segmentor.worker';
import { QUALITY_PRESETS } from '../worker/models';

type Quality = keyof typeof QUALITY_PRESETS;
// client-only mode

function useSegmentor() {
  const workerRef = useRef<Worker>();
  const apiRef = useRef<SegmentorWorkerApi>();

  useEffect(() => {
    const worker = new Worker(new URL('../worker/segmentor.worker.ts', import.meta.url), { type: 'module' });
    const api = wrap<SegmentorWorkerApi>(worker);
    workerRef.current = worker;
    apiRef.current = api;
    return () => {
      worker.terminate();
    };
  }, []);

  return apiRef;
}

export default function App() {
  const apiRef = useSegmentor();
  const [file, setFile] = useState<File | null>(null);
  const [imgBitmap, setImgBitmap] = useState<ImageBitmap | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [bgColor, setBgColor] = useState('#00000000');
  const [feather, setFeather] = useState(1.0);
  const [edgeRefine, setEdgeRefine] = useState(0.35);
  const [decontaminate, setDecontaminate] = useState(true);
  const [quality, setQuality] = useState<Quality>('fast');
  // client-only; no server mode
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState<'side' | 'swipe'>('side');
  const [exportFormat, setExportFormat] = useState<'png'|'webp'|'jpeg'>('png');
  const [exportQuality, setExportQuality] = useState(0.95);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return;
    (async () => {
      const bmp = await createImageBitmap(file);
      setImgBitmap((prev) => { if (prev) prev.close(); return bmp; });
      if (origUrl) URL.revokeObjectURL(origUrl);
      setOrigUrl(URL.createObjectURL(file));
    })();
  }, [file]);

  const process = async () => {
    if (!imgBitmap || !apiRef.current) return;
    setBusy(true);
    setStatus('Loading model…');
    try {
      const preset = QUALITY_PRESETS[quality];
      await apiRef.current!.ensureModelLoaded(preset.modelId);
      setStatus('Running segmentation…');
      const { mask, width, height } = await apiRef.current!.segment(imgBitmap, preset.modelId);
      setStatus('Compositing…');
      const outUrl = await compositeToDataUrl(imgBitmap, mask, width, height, bgColor, feather, edgeRefine, decontaminate, exportFormat, exportQuality);
      setResultUrl(outUrl);
    } catch (err: any) {
      console.error(err);
      setStatus(err?.message || 'Failed');
    } finally {
      setBusy(false);
      setStatus('');
    }
  };

  const reset = () => {
    setFile(null);
    if (imgBitmap) imgBitmap.close();
    setImgBitmap(null);
    if (origUrl) URL.revokeObjectURL(origUrl);
    setOrigUrl(null);
    setResultUrl(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><div className="logo">BR</div><div>
          <div style={{fontWeight:800}}>Background Remover</div>
          <div className="legend">Private, fast, client-only</div>
        </div></div>
        <div className="dropzone" onClick={() => inputRef.current?.click()}>
          <p>Drop an image here or click to choose</p>
          <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
        <label>Quality</label>
        <div className="chips">
          {(['fast','better','best'] as Quality[]).map(q => (
            <button key={q} className={"chip "+(quality===q?'selected':'')} onClick={() => setQuality(q)}>
              {q==='fast'?'Fast':q==='better'?'Better':'Best'}
            </button>
          ))}
        </div>
        <label>
          Edge feather: {feather.toFixed(2)}
          <input type="range" min={0} max={2} step={0.01} value={feather} onChange={(e) => setFeather(parseFloat(e.target.value))} />
        </label>
        <label>
          Edge refine: {edgeRefine.toFixed(2)}
          <input type="range" min={0.05} max={0.8} step={0.01} value={edgeRefine} onChange={(e) => setEdgeRefine(parseFloat(e.target.value))} />
        </label>
        <label className="row" style={{alignItems:'center'}}>
          <input type="checkbox" checked={decontaminate} onChange={(e) => setDecontaminate(e.target.checked)} />
          <span style={{marginLeft:8}}>Remove white halos (decontaminate)</span>
        </label>
        <label>
          Background color
          <input type="color" value={bgColor.slice(0,7)} onChange={(e) => setBgColor(e.target.value + 'FF')} />
        </label>
        <label>Export</label>
        <div className="row">
          <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value as any)}>
            <option value="png">PNG (transparent)</option>
            <option value="webp">WebP (transparent)</option>
            <option value="jpeg">JPEG (opaque)</option>
          </select>
          <input type="range" min={0.5} max={1} step={0.01} value={exportQuality} onChange={(e)=>setExportQuality(parseFloat(e.target.value))} />
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="primary" disabled={!imgBitmap || busy} onClick={process}>Remove Background</button>
          <button disabled={!file || busy} onClick={reset}>Reset</button>
        </div>
        {status && <p className="legend">{status}</p>}
        {resultUrl && (
          <a href={resultUrl} download={`result.${exportFormat==='jpeg'?'jpg':exportFormat}`}><button style={{ marginTop: 12 }}>Download {exportFormat.toUpperCase()}</button></a>
        )}
      </aside>
      <main className="main">
        <div className="toolbar">
          <div className="chips">
            <button className={"chip "+(compareMode==='side'?'selected':'')} onClick={()=>setCompareMode('side')}>Side by Side</button>
            <button className={"chip "+(compareMode==='swipe'?'selected':'')} disabled={!origUrl || !resultUrl} onClick={()=>setCompareMode('swipe')}>Swipe</button>
          </div>
          {busy && <div className="row"><div className="spinner" /> <span className="legend">Processing…</span></div>}
        </div>
        {compareMode==='side' ? (
          <div className="preview">
            <div className="panel checker">
              {origUrl ? <img src={origUrl} alt="Original" /> : <span className="legend">Original</span>}
            </div>
            <div className="panel checker">
              {resultUrl ? <img src={resultUrl} alt="Result" /> : <span className="legend">Result</span>}
            </div>
          </div>
        ) : (
          <div className="preview">
            <div className="panel checker" style={{ gridColumn: '1 / -1' }}>
              {origUrl && resultUrl ? <SwipeCompare a={origUrl} b={resultUrl} /> : <span className="legend">Load an image to compare</span>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function CanvasImage({ bmp }: { bmp: ImageBitmap }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0);
  }, [bmp]);
  return <canvas ref={ref} />
}

async function compositeToDataUrl(bmp: ImageBitmap, mask: Uint8ClampedArray, mw: number, mh: number, bgColor: string, feather: number, edgeRefine: number, decontaminate: boolean, format: 'png'|'webp'|'jpeg'='png', quality=0.95) {
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width; canvas.height = bmp.height;
  const ctx = canvas.getContext('2d')!;
  // Draw original
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // Scale mask to original size
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = mw; maskCanvas.height = mh;
  const mctx = maskCanvas.getContext('2d')!;
  const mimg = mctx.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) {
    const v = mask[i];
    mimg.data[i * 4 + 0] = v;
    mimg.data[i * 4 + 1] = v;
    mimg.data[i * 4 + 2] = v;
    mimg.data[i * 4 + 3] = 255;
  }
  mctx.putImageData(mimg, 0, 0);
  // Scale to original size
  const scaledMask = document.createElement('canvas');
  scaledMask.width = bmp.width; scaledMask.height = bmp.height;
  const sctx = scaledMask.getContext('2d')!;
  sctx.drawImage(maskCanvas, 0, 0, bmp.width, bmp.height);
  // Apply blur at full resolution for smoother edges
  if ((sctx as any).filter !== undefined && feather > 0) {
    (sctx as any).filter = `blur(${Math.max(0, feather)}px)`;
    const tmp2 = document.createElement('canvas');
    tmp2.width = bmp.width; tmp2.height = bmp.height;
    tmp2.getContext('2d')!.drawImage(scaledMask, 0, 0);
    sctx.clearRect(0,0,bmp.width,bmp.height);
    sctx.drawImage(tmp2, 0, 0);
    (sctx as any).filter = 'none';
  }
  const sdata = sctx.getImageData(0, 0, bmp.width, bmp.height).data;

  // Edge refine: push weak alpha to 0/1 within a window around 0.5
  const tHalf = 0.5;
  const halfWidth = Math.max(0.05, Math.min(0.8, edgeRefine)) / 2;
  const t0 = (tHalf - halfWidth) * 255;
  const t1 = (tHalf + halfWidth) * 255;

  // Composite: set alpha per mask; optionally fill bg color
  const bg = hexToRgba(bgColor || '#00000000');
  const spillR = 255, spillG = 255, spillB = 255; // assume white spill
  for (let i = 0; i < img.data.length; i += 4) {
    let a = sdata[i];
    // piecewise linear contrast around mid values
    if (a <= t0) a = 0; else if (a >= t1) a = 255; else a = Math.round(((a - t0) / (t1 - t0)) * 255);
    const an = a / 255;

    // Optional color decontamination to reduce white fringes around hair
    let r = img.data[i+0];
    let g = img.data[i+1];
    let b = img.data[i+2];
    if (decontaminate && an > 0 && an < 1) {
      const eps = 1e-3;
      const denom = Math.max(an, eps);
      // Estimate foreground by removing assumed white background contribution
      const fr = Math.max(0, Math.min(255, ((r - (1 - an) * spillR) / denom)));
      const fg = Math.max(0, Math.min(255, ((g - (1 - an) * spillG) / denom)));
      const fb = Math.max(0, Math.min(255, ((b - (1 - an) * spillB) / denom)));
      r = fr; g = fg; b = fb;
    }
    if (bg.a > 0) {
      // alpha blend with background color first
      const invA = 1 - an;
      img.data[i+0] = r * an + bg.r * invA;
      img.data[i+1] = g * an + bg.g * invA;
      img.data[i+2] = b * an + bg.b * invA;
      img.data[i+3] = 255;
    } else {
      img.data[i+0] = r;
      img.data[i+1] = g;
      img.data[i+2] = b;
      img.data[i+3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  const type = format==='png' ? 'image/png' : format==='webp' ? 'image/webp' : 'image/jpeg';
  if (type==='image/jpeg' && bg.a===0) {
    const under = document.createElement('canvas'); under.width = canvas.width; under.height = canvas.height;
    const uctx = under.getContext('2d')!; uctx.fillStyle = '#ffffff'; uctx.fillRect(0,0,under.width,under.height);
    uctx.drawImage(canvas,0,0);
    return under.toDataURL(type, quality);
  }
  return canvas.toDataURL(type, quality);
}

function hexToRgba(hex: string) {
  let h = hex.replace('#','');
  if (h.length === 6) h += 'ff';
  const n = parseInt(h, 16);
  return {
    r: (n >> 24) & 0xff,
    g: (n >> 16) & 0xff,
    b: (n >> 8) & 0xff,
    a: n & 0xff,
  };
}

function SwipeCompare({ a, b }: { a: string; b: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(0.5);
  const dragging = useRef(false);

  const move = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = Math.min(Math.max(clientX - r.left, 0), r.width);
    setSplit(r.width > 0 ? x / r.width : 0.5);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    move(e.clientX);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    move(e.clientX);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
  };

  return (
    <div
      className="compare-swipe"
      ref={ref}
      style={{ ['--split' as any]: `${split * 100}%` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <img className="imgA" src={a} alt="Original" />
      <img className="imgB" src={b} alt="Result" />
      <div className="slider" />
      <div className="handle" />
    </div>
  );
}

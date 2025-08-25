const CACHE_NAME = 'bgremover-cache-v1';
const PRECACHE = [
  '/',
  '/index.html',
  '/styles.css',
  // ORT JSEP assets
  '/ort/ort-wasm-simd-threaded.jsep.mjs',
  '/ort/ort-wasm-simd-threaded.jsep.wasm',
  // Models (optional, if present)
  '/models/u2netp.onnx',
  '/models/u2net.onnx',
  '/models/rmbg-1.4.onnx'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE.filter(Boolean)))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((resp) => {
      const copy = resp.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
      return resp;
    }).catch(() => cached))
  );
});

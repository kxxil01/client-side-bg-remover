import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App';

// In dev: aggressively clear any old SW/caches that might interfere
if (import.meta.env.DEV) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister())).catch(() => {});
  }
  if (typeof (window as any).caches !== 'undefined') {
    (window as any).caches.keys().then((keys: string[]) => keys.forEach(k => (window as any).caches.delete(k))).catch(() => {});
  }
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { PWA_MANIFEST } from './pwa-manifest.ts';
import {
  APPLE_TOUCH_ICON_B64, ICON_192_B64, ICON_512_B64, ICON_MASKABLE_512_B64,
  OG_IMAGE_B64, SCREENSHOT_NARROW_B64, SCREENSHOT_WIDE_B64,
} from './pwa-assets.ts';

const projectDir = path.dirname(fileURLToPath(import.meta.url));

/* Stage 4 distribution: emit the PWA manifest, owl icons, OG share card,
   manifest screenshots, an offline fallback page and the service worker.
   Binary art is base64-embedded in pwa-assets.ts (snapshot pushes are
   UTF-8 only) and decoded here into real PNG/JPG files. The SW precache
   list is built from the actual hashed bundle file names, so the solo
   games work fully offline after the first visit. */
function stage4PwaPlugin(): Plugin {
  const b64 = (s: string) => Buffer.from(s, 'base64');
  return {
    name: 'stage4-pwa',
    generateBundle(_options, bundle) {
      const emit = (fileName: string, source: string | Buffer) =>
        this.emitFile({ type: 'asset', fileName, source });
      emit('manifest.json', JSON.stringify(PWA_MANIFEST, null, 2));
      emit('icons/icon-192.png', b64(ICON_192_B64));
      emit('icons/icon-512.png', b64(ICON_512_B64));
      emit('icons/icon-maskable-512.png', b64(ICON_MASKABLE_512_B64));
      emit('icons/apple-touch-icon.png', b64(APPLE_TOUCH_ICON_B64));
      emit('og-image.jpg', b64(OG_IMAGE_B64));
      emit('screenshots/hall-wide.jpg', b64(SCREENSHOT_WIDE_B64));
      emit('screenshots/hall-narrow.jpg', b64(SCREENSHOT_NARROW_B64));
      emit('offline.html', OFFLINE_HTML);
      const bundleFiles = Object.keys(bundle).filter((f) => /\.(js|css|woff2?)$/.test(f)
        || (/\.svg$/.test(f) && !/motion|vd8-map|vd15-|vd17-|-walk|attackdeath|hall-village|match-bg/.test(f)));
      const precache = [
        './', './index.html', './manifest.json', './offline.html', './icon.svg',
        './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
        ...bundleFiles.map((f) => `./${f}`),
      ];
      let hash = 0;
      const seed = precache.join('|');
      for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
      const version = `myanrena-${(hash >>> 0).toString(36)}`;
      emit('sw.js', serviceWorkerSource(version, precache));
    },
  };
}

const OFFLINE_HTML = `<!doctype html>
<html lang="my"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>MyanRena — Offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070b14;color:#f6d98a;font-family:system-ui,sans-serif;text-align:center;padding:24px}img{width:128px;height:128px;border-radius:28px}button{margin-top:18px;padding:12px 28px;border-radius:999px;border:1px solid #f2c878;background:linear-gradient(180deg,#8a5a13,#5c3a0a);color:#fff7e0;font-weight:700;font-size:16px;cursor:pointer}</style>
</head><body><div>
<img src="./icons/icon-192.png" alt="MyanRena">
<h1>MyanRena</h1>
<p>အင်တာနက် မရှိသေးပါ။ တစ်ကြိမ် ဖွင့်ထားဖူးလျှင် ဂိမ်းခန်းမကို offline ကစားနိုင်ပါသည်။</p>
<p style="color:#cbd5e1">You are offline. Reconnect, then try again.</p>
<button onclick="location.href='./'">ပြန်စမ်းမည် / Retry</button>
</div></body></html>`;

function serviceWorkerSource(version: string, precache: string[]): string {
  return `/* MyanRena service worker (Stage 4) — offline solo play.
   Precache: app shell + hashed JS/CSS/art. Runtime: stale-while-revalidate
   for same-origin assets, cache-first for Google Fonts. Firebase/API calls
   are never cached. A new worker waits until the player accepts the
   in-app update prompt (SKIP_WAITING message). */
const VERSION = ${JSON.stringify(version)};
const PRECACHE = ${JSON.stringify(precache)};
const RUNTIME = VERSION + '-runtime';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      Promise.allSettled(PRECACHE.map((url) => cache.add(url)))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !isFont) return; // Firebase etc: network only

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(async () =>
          (await caches.match('./index.html', { ignoreSearch: true })) ||
          (await caches.match('./offline.html')) ||
          Response.error()
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: false }).then((cached) => {
      const network = fetch(request)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(isFont ? RUNTIME : VERSION).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
`;
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), stage4PwaPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(projectDir, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: { output: { manualChunks: (id: string) => {
      if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) return 'firebase';
      if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react';
      if (id.includes('node_modules/three')) return 'three3d';
      if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) return 'motion';
      return undefined;
    } } },
  },
});

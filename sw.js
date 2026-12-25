// Offline support + always up to date:
// the program is fetched fresh from the server (bypassing the browser's HTTP cache) and stored; offline the stored copy is used.
// The scans are big (about 40 MB) and hardly ever change: they have a cache of their own that survives program updates.
const CACHE = 'cube-swap-v7';
const SCANS = 'cube-swap-scans-1';            // raise the number when a file in models/ is REPLACED (new files need no change here)
const FILES = ['./', 'index.html', 'js/consts.js', 'js/motifs.js', 'js/mathmotifs.js', 'js/mathmotifs2.js', 'js/mathmotifs3.js', 'js/scenes.js', 'js/scenes2.js', 'js/scenes3.js', 'js/scenes4.js', 'js/living.js', 'js/live.js', 'js/relief.js', 'js/generate.js', 'js/genworker.js', 'js/scanmesh.js', 'js/puzzle.js', 'js/sound.js', 'js/i18n.js', 'js/facts.js', 'js/album.js', 'js/photo.js', 'style.css', 'js/volume.js', 'js/tour.js', 'js/albumui.js', 'js/pwa.js', 'vendor/three.module.min.js', 'manifest.webmanifest', 'icons/motifs.webp', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const MODELS = ['models/mountains.dem', 'models/canyons.dem', 'models/dragon.bin', 'models/brain.bin', 'models/skull.bin', 'models/heart.bin', 'models/abdomen.bin', 'models/torso.bin', 'models/headct.bin', 'models/ctabdomen.vol', 'models/mrihead.vol', 'models/cthead.vol', 'models/mni.vol', 'models/mrit2.vol', 'models/visiblehuman.vol', 'models/iguana.vol', 'models/mrisurface.bin', 'models/mnibrain.bin'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = await caches.open('cube-swap-v3');                    // take over scans that are already on the device
    if (await old.match('js/scenes.js')){ const c = await caches.open(SCANS); for (const f of MODELS){ const r = await old.match(f); if (r && !(await c.match(f))) await c.put(f, r); } }
    for (const k of await caches.keys()) if (k.startsWith('cube-swap-') && k !== CACHE && k !== SCANS) await caches.delete(k);
    await self.clients.claim();
  })());
});
// the page asks for this (menu, or by itself in the installed app): store the scans that are still missing, one after the other
self.addEventListener('message', e => {
  if (e.data !== 'scans') return;
  const port = e.ports[0];
  e.waitUntil((async () => {
    const c = await caches.open(SCANS); let done = 0, failed = 0;
    for (const f of MODELS){
      try { if (!(await c.match(f))) await c.add(f); done++; } catch { failed++; }
      port?.postMessage({done, total:MODELS.length, failed, end:done + failed === MODELS.length});
    }
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/models/')){
    e.respondWith(caches.open(SCANS).then(async c => {
      const hit = await c.match(req, {ignoreSearch: true}); if (hit) return hit;
      const res = await fetch(req); if (res.ok) e.waitUntil(c.put(req, res.clone())); return res;
    }));
    return;
  }
  e.respondWith(
    fetch(req.url, {cache:'no-cache', credentials:'same-origin'}).then(res => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(url.origin + url.pathname, copy))); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});

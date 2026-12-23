// Offline support + always up to date:
// online every file is fetched fresh from the server (bypassing the browser's HTTP cache) and stored;
// offline the stored copy is used.
const CACHE = 'cube-swap-v3';
const FILES = ['./', 'index.html', 'js/consts.js', 'js/motifs.js', 'js/mathmotifs.js', 'js/extramotifs.js', 'js/scenes.js', 'vendor/three.module.min.js', 'models/brain.bin', 'models/skull.bin', 'models/heart.bin', 'models/abdomen.bin', 'models/torso.bin', 'models/headct.bin', 'models/ctabdomen.vol', 'models/mrihead.vol', 'models/cthead.vol', 'models/mni.vol', 'models/mrit2.vol', 'models/visiblehuman.vol', 'models/iguana.vol', 'models/mrisurface.bin', 'models/mnibrain.bin', 'manifest.webmanifest',
               'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req.url, {cache:'no-cache', credentials:'same-origin'}).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match('index.html')))
  );
});

// Service worker : l'app entière est mise en cache pour fonctionner hors ligne.
// Pense à incrémenter VERSION à chaque mise en ligne d'une nouvelle version.
const VERSION = 'sentier-v3';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './css/style.css',
  './js/app.js', './js/core.js', './js/ui.js', './js/config.js', './js/data.js', './js/chapters.js',
  './js/engine.js', './js/store.js', './js/migrate.js', './js/integrations.js', './js/avatar.js', './js/sfx.js',
  './js/map.js', './js/trophies.js',
  './js/legacy/v1-engine.js', './js/legacy/v1-data.js',
  './js/views/jour.js', './js/views/cahier.js', './js/views/livre.js', './js/views/quetes.js', './js/views/heros.js', './js/views/sacoche.js',
  './js/views/veillee.js', './js/views/conseil.js', './js/views/carte.js', './js/views/succes.js',
  './fonts/cinzel.woff2', './fonts/alegreya.woff2',
  './icons/icon.svg', './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' contourne le cache HTTP du navigateur (GitHub Pages garde 10 min) :
  // sans ça, une nouvelle version pourrait embarquer d'anciens fichiers.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache d'abord (instantané, hors ligne), puis mise à jour en arrière-plan.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req, { cache: 'no-cache' })
        .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => null);
      if (cached) { e.waitUntil(network); return cached; }
      const res = await network;
      if (res) return res;
      if (req.mode === 'navigate') return cache.match('./index.html');
      return Response.error();
    })
  );
});

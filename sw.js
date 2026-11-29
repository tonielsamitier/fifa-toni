// ---------------------------------------------------------------------------
//  Service worker: keeps the whole game on the device so it also starts with
//  no connection. Every path is relative, so it works from any sub-folder of
//  GitHub Pages. Bump CACHE when the files change.
// ---------------------------------------------------------------------------

const CACHE = 'futbol-arcade-v32';

const SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './src/main.js',
  './src/ligasEquipos.js',
  './src/plantillas.js',
  './src/escudos.js',
  './src/presentacion.js',
  './src/gala.js',
  './src/historial.js',
  './src/palmares.js',
  './src/vitrina.js',
  './src/temporada.js',
  './src/champions.js',
  './src/trofeos.js',
  './src/config.js',
  './src/input.js',
  './src/audio.js',
  './src/view.js',
  './src/pitch.js',
  './src/entities.js',
  './src/coach.js',
  './src/ai.js',
  './src/hud.js',
  './src/game.js',
  './icons/icon.svg',
  './icons/fondo.png',
  './icons/musica%20fondo.mp3',
  './icons/prensa.mp3',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // navigations: serve the cached shell, refresh from the network when possible
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // everything else: cache first, then network (and keep what comes back)
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});

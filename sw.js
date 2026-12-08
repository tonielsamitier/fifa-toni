// ---------------------------------------------------------------------------
//  Service worker: keeps the whole game on the device so it also starts with
//  no connection. Every path is relative, so it works from any sub-folder of
//  GitHub Pages.
//
//  Estrategia: RED PRIMERO para la página, los scripts y los estilos, y caché
//  sólo cuando no hay red. Con esto, en cuanto se suben los archivos nuevos a
//  GitHub Pages, al recargar (PC o móvil) entra la versión nueva al momento; la
//  copia guardada sólo se usa sin conexión.
//
//  El nombre de la caché NO se escribe a mano: tools/make-dist.ps1 sustituye
//  b20261208095324 por la fecha del build, así que cada build trae un service worker
//  distinto, el navegador lo instala y borra la caché anterior.
// ---------------------------------------------------------------------------

const BUILD = 'b20261208095324';
const CACHE = 'futbol-arcade-' + BUILD;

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
  './src/leyendas.js',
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

// Lo que se pide a la red primero: la página y el código. Las fotos, los
// escudos, la música y el vídeo se siguen sacando de la caché (son grandes y no
// cambian), y así el juego abre rápido incluso con mala cobertura.
const RED_PRIMERO = /\.(?:html|js|css|webmanifest|json)$/i;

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

function guardar(req, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return;
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const esNavegacion = req.mode === 'navigate';
  const redPrimero = esNavegacion || RED_PRIMERO.test(url.pathname);

  if (redPrimero) {
    // Red primero: si hay conexión, lo que se pinta es lo que está publicado
    // ahora mismo. La copia guardada sólo entra cuando la red falla.
    event.respondWith(
      fetch(req, esNavegacion ? { cache: 'no-store' } : undefined)
        .then((res) => {
          guardar(req, res);
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          if (esNavegacion) return caches.match('./index.html');
          return new Response('', { status: 504, statusText: 'sin conexión' });
        }))
    );
    return;
  }

  // Fotos, música y vídeo: caché primero, y lo que llega se queda guardado.
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        guardar(req, res);
        return res;
      });
    })
  );
});

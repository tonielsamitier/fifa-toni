// ---------------------------------------------------------------------------
//  Service worker: guarda en el móvil/PC SÓLO los archivos de icons/ (los
//  iconos, la foto de fondo y los sonidos cortos). La página, los estilos y
//  todos los .js se piden SIEMPRE a la red, sin caché ninguna, para que al
//  recargar entre siempre la versión recién publicada y nunca una copia vieja.
//  Every path is relative, so it works from any sub-folder of GitHub Pages.
//
//  - install: precarga icons/ y llama a self.skipWaiting(), así el service
//    worker nuevo toma el mando sin esperar a que se cierren las pestañas.
//  - activate: borra las cachés de builds anteriores y llama a
//    self.clients.claim(), para mandar ya sobre las pestañas abiertas.
//  - fetch: .html, .css y .js → red directa (cache: 'no-store'); icons/ →
//    caché primero y lo que llega se guarda; lo demás → red, sin guardar.
//
//  El nombre de la caché NO se escribe a mano: tools/make-dist.ps1 sustituye
//  b20261226133406 por la fecha del build, así que cada build trae un service worker
//  distinto, el navegador lo instala y borra la caché anterior.
// ---------------------------------------------------------------------------

const BUILD = 'b20261226133406';
const CACHE = 'futbol-arcade-' + BUILD;

// Lo ÚNICO que se precarga y se guarda: la carpeta icons/. Nada de .js, .css
// ni .html entra en la caché, así que nunca se puede servir código viejo.
const SHELL = [
  './icons/icon.svg',
  './icons/fondo.png',
  './icons/musica%20fondo.mp3',
  './icons/prensa.mp3',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

// La página y el código: siempre a la red, nunca a la caché.
const SIEMPRE_RED = /\.(?:html|js|css)$/i;

// La carpeta que sí vive en la caché.
const ES_ICONO = /\/icons\//i;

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

  // 1) La página, los estilos y los scripts: RED DIRECTA, sin caché del
  //    navegador y sin guardar copia. Si no hay conexión sale el error de la
  //    red: es preferible a arrancar con una versión vieja del juego.
  if (esNavegacion || SIEMPRE_RED.test(url.pathname)) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // 2) icons/: la única carpeta que vive en la caché. Se mira primero la
  //    copia guardada y, si no está, se pide y se guarda.
  if (ES_ICONO.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          guardar(req, res);
          return res;
        });
      })
    );
    return;
  }

  // 3) Todo lo demás (manifest, etc.): a la red y sin guardar nada.
  event.respondWith(fetch(req));
});

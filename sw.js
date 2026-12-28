// Guarda la app para abrirla sin internet. Subir VERSION en cada publicación.
const VERSION = 'v21';
const CACHE = `suna-${VERSION}`;
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/anual.css', 'css/diseno.css', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['app', 'analitica', 'limpieza', 'anual', 'ui/anual', 'plan', 'ui/plan', 'nota', 'ui/nota', 'entrenador', 'ui/entrenador', 'ui/cuerpo', 'sueno', 'ui/sueno', 'estado', 'ui/estado', 'ui/calendario', 'ui/semana', 'ui/analitica', 'calculos', 'datos', 'deportes', 'fit', 'procesar', 'repo', 'ui/base', 'ui/compartir', 'ui/detalle', 'ui/graficas', 'ui/inicio', 'ui/lista', 'ui/mapa', 'ui/mas', 'ui/progreso'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('suna-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, cacheName: CACHE }).then((r) => r || fetch(e.request)));
});

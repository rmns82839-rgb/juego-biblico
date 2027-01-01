const CACHE = 'david-v13';
const FIJOS = ['/', '/manifest.webmanifest', '/icono-192.png',
  ...['david', 'goliat', 'leon', 'oso', 'oveja'].map((n) => `/modelos/${n}.glb`)];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Los archivos compilados cambian de nombre: se leen de la portada.
    const html = await (await fetch('/', { cache: 'no-store' })).text();
    await cache.addAll([...FIJOS, ...(html.match(/\/assets\/[^"']+/g) ?? [])]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((n) => Promise.all(n.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Con internet trae lo último; sin internet usa lo guardado.
// Los modelos salen del caché y se refrescan por detrás.
self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardado = await cache.match(request, { ignoreVary: true });
    const red = fetch(request).then((r) => {
      if (r.ok) cache.put(request, r.clone());
      return r;
    });
    if (guardado && url.pathname !== '/') {
      e.waitUntil(red.catch(() => {}));
      return guardado;
    }
    return red.catch(() => guardado ?? Response.error());
  })());
});

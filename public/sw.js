// ─── Spotify Local PWA — Service Worker Offline (App Shell + Static Assets) ──
// • Cachea el App Shell, rutas principales, iconos y assets /_next/static/.
// • Ignora peticiones blob:, data:, Range de audio, HMR y llamadas externas.
// • No toca jamás IndexedDB (las pistas MP3 viven íntegramente en cliente).

const CACHE_NAME = 'spotify-local-shell-v11';

const APP_SHELL = [
  '/',
  '/library',
  '/search',
  '/manifest.json',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon.svg',
];

async function precacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  const discoveredStatic = new Set();

  await Promise.allSettled(
    APP_SHELL.map(async (url) => {
      const res = await fetch(url, { cache: 'reload' });
      if (!res.ok) return;

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        const html = await res.clone().text();
        const matches = html.match(/\/_next\/static\/[^"'\\\s<>()]+/g);
        if (matches) {
          for (const assetUrl of matches) discoveredStatic.add(assetUrl);
        }
      }

      await cache.put(url, res);
    }),
  );

  // Precachea los CSS/JS de /_next/static/ referenciados por el HTML inicial
  if (discoveredStatic.size > 0) {
    await Promise.allSettled(
      Array.from(discoveredStatic).map(async (assetUrl) => {
        const res = await fetch(assetUrl);
        if (res.ok) await cache.put(assetUrl, res);
      }),
    );
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precacheAppShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/manifest.json' ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|woff2?|css|js)$/.test(pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const rawUrl = request.url;
  if (rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) return;

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (request.headers.has('range')) return;
  if (
    url.pathname.startsWith('/_next/webpack-hmr') ||
    url.pathname.startsWith('/__nextjs')
  ) {
    return;
  }

  // 1. Navegación HTML: Network-First con fallback offline a ruta cacheada o '/'
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(url.pathname, { ignoreVary: true })) ||
            (await cache.match('/', { ignoreVary: true })) ||
            Response.error()
          );
        }),
    );
    return;
  }

  // 2. Recursos estáticos (/_next/static/, /icons/, fuentes, CSS, JS): Cache-First
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached =
          (await cache.match(request, { ignoreVary: true })) ||
          (await cache.match(url.pathname, { ignoreVary: true }));
        if (cached) return cached;

        try {
          const response = await fetch(request);
          if (response && response.ok) {
            await cache.put(request, response.clone());
          }
          return response;
        } catch {
          return Response.error();
        }
      }),
    );
    return;
  }

  // 3. Resto de peticiones del mismo origen (ej. payloads RSC): Network-First con fallback a caché
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (
          (await cache.match(request, { ignoreVary: true })) ||
          Response.error()
        );
      }),
  );
});

// AUTO-GENERATED FILE — edita scripts/sw.template.js en lugar de public/sw.js
// ─── Kova — Service Worker Offline (Plantilla de Build) ──────────────────────
// • Generado en public/sw.js mediante scripts/generate-sw.mjs.
// • Precachea el App Shell sin silenciar fallos y espera { type: 'SKIP_WAITING' }
//   para no interrumpir jamás una pista de audio en reproducción.
// • No toca IndexedDB ni intercepta blobs/streams locales.

const CACHE_NAME = 'kova-cache-9b7bb94-1796860859658';
const NAVIGATION_TIMEOUT_MS = 3500;

const APP_SHELL = [
  '/',
  '/library',
  '/search',
  '/manifest.json',
  '/favicon.ico',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon.svg',
];

const NEXT_STATIC_CHUNK_RE =
  /\/_next\/static\/[^"'\\\s<>(),;]+\.(?:js|mjs|css|woff2?|ttf|otf|svg|png|jpe?g|webp|ico)(?:\?[^"'\\\s<>(),;]*)?/g;

async function precacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  const discoveredStatic = new Set();

  await Promise.all(
    APP_SHELL.map(async (url) => {
      const response = await fetch(url, { cache: 'reload' });
      if (!response.ok) {
        throw new Error(`[SW] Fallo al precachear ${url} (${response.status})`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        const html = await response.clone().text();
        const matches = html.match(NEXT_STATIC_CHUNK_RE);
        if (matches) {
          for (const assetUrl of matches) {
            discoveredStatic.add(assetUrl);
          }
        }
      }

      await cache.put(url, response);
    }),
  );

  if (discoveredStatic.size > 0) {
    await Promise.all(
      Array.from(discoveredStatic).map(async (assetUrl) => {
        const response = await fetch(assetUrl, { cache: 'reload' });
        if (!response.ok) {
          throw new Error(`[SW] Fallo al precachear chunk ${assetUrl} (${response.status})`);
        }
        await cache.put(assetUrl, response);
      }),
    );
  }
}

self.addEventListener('install', (event) => {
  // No ejecutamos self.skipWaiting() automáticamente para no cortar audio activo.
  event.waitUntil(precacheAppShell());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

function isPublicStaticAsset(pathname) {
  if (pathname.startsWith('/_next/')) return false;
  return (
    pathname === '/manifest.json' ||
    pathname === '/favicon.ico' ||
    pathname.startsWith('/icons/') ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|gif|woff2?|ttf|otf|webmanifest)$/.test(pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const rawUrl = request.url;
  if (
    rawUrl.startsWith('blob:') ||
    rawUrl.startsWith('data:') ||
    rawUrl.startsWith('chrome-extension:')
  ) {
    return;
  }

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  if (request.headers.has('range')) return;
  if (
    url.pathname.startsWith('/_next/webpack-hmr') ||
    url.pathname.startsWith('/__nextjs')
  ) {
    return;
  }

  // 1. Navegación HTML: Network-First con timeout de 3500 ms y fallback al App Shell cacheado
  if (request.mode === 'navigate') {
    const resolveCachedShell = async () => {
      const cache = await caches.open(CACHE_NAME);
      return (
        (await cache.match(url.pathname, { ignoreVary: true })) ||
        (url.pathname.startsWith('/library/')
          ? await cache.match('/library', { ignoreVary: true })
          : null) ||
        (await cache.match('/', { ignoreVary: true }))
      );
    };

    event.respondWith(
      (async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);

        try {
          const response = await fetch(request, { signal: controller.signal });
          clearTimeout(timeoutId);

          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, copy)),
            );
            return response;
          }

          return (await resolveCachedShell()) || response;
        } catch {
          clearTimeout(timeoutId);
          return (await resolveCachedShell()) || Response.error();
        }
      })(),
    );
    return;
  }

  // 2. Chunks inmutables de Next.js (/_next/static/): Cache-First con escritura en waitUntil
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached =
          (await cache.match(request, { ignoreVary: true })) ||
          (await cache.match(url.pathname, { ignoreVary: true }));
        if (cached) return cached;

        try {
          const response = await fetch(request);
          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(cache.put(request, copy));
          }
          return response;
        } catch {
          return Response.error();
        }
      })(),
    );
    return;
  }

  // 3. Iconos, manifest.json y estáticos de public/: Stale-While-Revalidate con waitUntil
  if (isPublicStaticAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached =
          (await cache.match(request, { ignoreVary: true })) ||
          (await cache.match(url.pathname, { ignoreVary: true }));

        if (cached) {
          event.waitUntil(
            fetch(request)
              .then((response) => {
                if (response && response.ok) {
                  return cache.put(request, response.clone());
                }
              })
              .catch(() => {
                /* Sin conexión: se mantiene la versión cacheada */
              }),
          );
          return cached;
        }

        try {
          const response = await fetch(request);
          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(cache.put(request, copy));
          }
          return response;
        } catch {
          return Response.error();
        }
      })(),
    );
    return;
  }

  // 4. Peticiones RSC (cabecera RSC: 1 o parámetro _rsc): clave normalizada sin hash efímero _rsc
  const isRscRequest =
    request.headers.get('rsc') === '1' || url.searchParams.has('_rsc');

  if (isRscRequest) {
    const cleanParams = new URLSearchParams(url.search);
    cleanParams.delete('_rsc');
    const segmentHeader = request.headers.get('next-router-segment-prefetch') || '';
    const prefetchFlag = request.headers.get('next-router-prefetch') ? '1' : '0';
    const queryPart = cleanParams.toString();
    const rscCacheKey = `${url.pathname}?${queryPart ? `${queryPart}&` : ''}__kova_rsc=1&p=${prefetchFlag}&s=${encodeURIComponent(segmentHeader)}`;
    const rscFallbackKey = `${url.pathname}?__kova_rsc=1&p=0&s=`;

    event.respondWith(
      (async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);

        try {
          const response = await fetch(request, { signal: controller.signal });
          clearTimeout(timeoutId);

          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(rscCacheKey, copy)),
            );
          }
          return response;
        } catch {
          clearTimeout(timeoutId);
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(rscCacheKey, { ignoreVary: true })) ||
            (await cache.match(rscFallbackKey, { ignoreVary: true })) ||
            Response.error()
          );
        }
      })(),
    );
    return;
  }

  // 5. Resto de peticiones GET del mismo origen: Network-First con fallback a caché
  event.respondWith(
    (async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);

      try {
        const response = await fetch(request, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (response && response.ok) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)),
          );
        }
        return response;
      } catch {
        clearTimeout(timeoutId);
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(request, { ignoreVary: true })) || Response.error();
      }
    })(),
  );
});

const CACHE_NAME = 'cupido-v2';
const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRECACHE_URLS);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== 'cupido-share')
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          const form = await event.request.formData();
          const file = form.get('chat');
          const text = form.get('text') ?? '';
          let fileName = 'shared-chat.txt';
          let body = text;
          if (file instanceof File) {
            fileName = file.name;
            body = file;
          } else if (typeof text === 'string') {
            body = new Blob([text], { type: 'text/plain' });
          } else {
            body = new Blob([], { type: 'text/plain' });
          }
          const cache = await caches.open('cupido-share');
          const headers = new Headers();
          headers.set('X-File-Name', encodeURIComponent(fileName));
          const response = new Response(body, { headers });
          await cache.put('/shared-chat', response);
          return Response.redirect('/importa?shared=1', 303);
        } catch {
          return Response.redirect('/importa?shared=1', 303);
        }
      })()
    );
    return;
  }
  if (event.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first, fallback to cached '/' for offline shell.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy));
          }
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Static assets under /assets/ are content-hashed, so cache-first is safe.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        });
      })
    );
    return;
  }

  // Other same-origin GET requests go straight to network.
  event.respondWith(fetch(event.request));
});

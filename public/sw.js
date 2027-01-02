const CACHE_PREFIX = 'dnf-shell-';
const CACHE_VERSION = '__DNF_BUILD_CACHE_VERSION__';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const APP_SHELL = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest'];
const MAX_CACHE_ENTRIES = 120;
const MAX_CACHEABLE_BYTES = 5 * 1024 * 1024; // Avoid caching oversized responses

async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_CACHE_ENTRIES) return;
    // Preserve core app shell entries first when evicting oldest extras
    const shellSet = new Set(APP_SHELL.map((p) => new URL(p, self.location.origin).href));
    const evictable = keys.filter((req) => !shellSet.has(req.url));
    const excess = keys.length - MAX_CACHE_ENTRIES;
    for (let i = 0; i < Math.min(excess, evictable.length); i++) {
      await cache.delete(evictable[i]);
    }
  } catch {
    // Cache trimming is best-effort
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never intercept service worker script itself so browser always sees updates
  if (url.pathname === '/sw.js') return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') {
            const clone = res.clone();
            void caches.open(CACHE_NAME).then((c) => c.put('/index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const cl = res.headers.get('content-length');
          const tooBig = cl && /^\d+$/.test(cl) && Number(cl) > MAX_CACHEABLE_BYTES;
          if (!tooBig) {
            const clone = res.clone();
            void caches.open(CACHE_NAME).then(async (c) => {
              await c.put(req, clone);
              await trimCache(c);
            });
          }
        }
        return res;
      });
    })
  );
});
